import { Conversions } from 'casper-js-sdk';
import {
  ICasperSigner,
  ISwapFlowDeps,
  ISwapFlowState,
  ITransactionStatusRepository,
  IWaitForTransactionParams,
  IWrapFlowState,
  SwapFlowEvent,
  WrapFlowEvent,
  createLedgerSigner,
  createPrivateKeySigner,
  createSwapFlowRunner,
  createWrapFlowRunner,
  getNodeErrorDetails,
  initialSwapFlowState,
  initialWrapFlowState,
  isLedgerSignatureCancelled,
  isTransactionTimeoutError,
  swapFlowReducer,
  wrapFlowReducer
} from 'casper-wallet-core';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState
} from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { ErrorMessages, getCasperNetwork } from '@src/constants';

import { useAccountManager } from '@popup/hooks/use-account-actions-with-events';
import { RouterPath, useTypedNavigate } from '@popup/router';

import { fetchAccountSecretKey } from '@background/handlers/vault-secrets';
import { accountPendingDeployHashesChanged } from '@background/redux/account-info/actions';
import { ledgerSwapPayloadChanged } from '@background/redux/ledger/actions';
import { selectLedgerNewWindowId } from '@background/redux/ledger/selectors';
import {
  selectActiveNetworkSetting,
  selectIsCasper2Network,
  selectSwapDeadlineSetting,
  selectSwapSlippageSetting
} from '@background/redux/settings/selectors';
import { dispatchToMainStore } from '@background/redux/utils';
import {
  selectIsActiveAccountFromLedger,
  selectVaultActiveAccount
} from '@background/redux/vault/selectors';
import {
  casperTransactionsRepository,
  dexContractRepository,
  transactionStatusRepository
} from '@background/signing-repositories';

import { CasperWalletSupports } from '@content/sdk-types';

import { createAsymmetricKeys } from '@libs/crypto/create-asymmetric-key';
import { ErrorPath, createErrorLocationState } from '@libs/layout';
import {
  getTransactionErrorCopy,
  isLedgerFailure
} from '@libs/services/core-errors';
import { ledger } from '@libs/services/ledger';

import {
  SubmitGuardAction,
  SwapFlowOutcome,
  canSubmit,
  foldSubmitGuard,
  initialSubmitGuard,
  isSubmitLocked,
  resolveCancelReaction,
  resolveSwapFlowOutcome,
  resolveWrapFlowOutcome
} from './flow-events';
import { ILedgerSwapPayload, serializeLedgerSwapPayload } from './ledger-trade';
import { toStartSwapFlowParams } from './swap-flow-params';
import {
  isParkedFor,
  resolveParkedSwapPayload,
  withoutPendingApproval
} from './swap-repark';
import {
  ISentApproval,
  ISwapRun,
  ISwapRunTarget,
  createCancellableSigner,
  findBlockingRun,
  forgetSentApproval,
  forgetSettledApproval,
  openSwapRun,
  recallSentApproval,
  rememberSentApproval,
  rememberUnseenRun,
  takeUnseenRun
} from './swap-run';
import { ISwapReviewData } from './types';

interface UseSwapSubmitParams {
  review: ISwapReviewData | null;
  onSubmitted: () => void;
  onLedgerStep: () => void;
}

export interface ISwapSubmitApi {
  submit: () => Promise<void>;
  /**
   * Must run from the page's `beforeLedgerActionCb`: the Connect CTA clears the whole ledger
   * slice before calling it.
   */
  parkLedgerPayload: () => Promise<void>;
  /**
   * Stops the running swap or wrap and clears its progress. What it already sent still reaches
   * Activity, and the next `submit` waits until it can send nothing more.
   */
  cancelRun: () => void;
  flowState: SwapSubmitState;
  isProcessing: boolean;
  /** The reviewed trade already went out, so its CTA stays disabled. */
  isSubmitted: boolean;
  /** `submit` is held back by a run the user left. */
  isWaitingForPreviousRun: boolean;
}

type SwapSubmitState =
  | { kind: 'swap'; state: ISwapFlowState }
  | { kind: 'wrap'; state: IWrapFlowState };

type Resettable<TEvent> = TEvent | { type: 'reset' };

const resettableSwapReducer = (
  state: ISwapFlowState,
  event: Resettable<SwapFlowEvent>
): ISwapFlowState =>
  event.type === 'reset' ? initialSwapFlowState : swapFlowReducer(state, event);

const resettableWrapReducer = (
  state: IWrapFlowState,
  event: Resettable<WrapFlowEvent>
): IWrapFlowState =>
  event.type === 'reset' ? initialWrapFlowState : wrapFlowReducer(state, event);

// InvalidDeploy and InvalidTransaction. Any other error leaves open whether the node took it.
const REFUSED_TRANSACTION_RPC_CODES = [-32008, -32016];

const isNodeRejection = (error: unknown): boolean => {
  const code = getNodeErrorDetails(error)?.code;

  return code != null && REFUSED_TRANSACTION_RPC_CODES.includes(code);
};

// An approval that failed on chain or outlived its TTL grants nothing, so a retry must not wait
// for it. A lookup error or a cancelled wait says nothing about it.
const approvalAwareStatusRepository: ITransactionStatusRepository = {
  observeTransaction: params =>
    transactionStatusRepository.observeTransaction(params),
  waitForTransaction: async params => {
    try {
      const outcome =
        await transactionStatusRepository.waitForTransaction(params);

      if (outcome.status === 'failure') {
        forgetSettledApproval(params.hash);
      }

      return outcome;
    } catch (error) {
      if (isTransactionTimeoutError(error)) {
        forgetSettledApproval(params.hash);
      }

      throw error;
    }
  }
};

// Long enough for one lookup; the user is waiting for the success screen.
const SENT_RUN_LOOKUP_TIMEOUT_MS = 5_000;

// Only an executed failure counts: a pending transaction or a failed lookup proves nothing.
const hasFailedOnChain = async (
  params: Pick<IWaitForTransactionParams, 'hash' | 'isDeploy' | 'network'>,
  signal: AbortSignal
): Promise<boolean> => {
  try {
    const outcome = await transactionStatusRepository.waitForTransaction({
      ...params,
      timeoutMs: SENT_RUN_LOOKUP_TIMEOUT_MS,
      lookupGraceMs: 0,
      signal
    });

    return outcome.status === 'failure';
  } catch {
    return false;
  }
};

/**
 * Runs the swap or wrap flow `review` names, folding its `events$` through core's reducer. The
 * runner and its signer are built at submit time, so the secret key's lifetime matches the flow's.
 */
export const useSwapSubmit = ({
  review,
  onSubmitted,
  onLedgerStep
}: UseSwapSubmitParams): ISwapSubmitApi => {
  const { t } = useTranslation();
  const navigate = useTypedNavigate();
  const { changeActiveAccountSupportsWithEvent } = useAccountManager();

  const [swapState, dispatchSwap] = useReducer(
    resettableSwapReducer,
    initialSwapFlowState
  );
  const [wrapState, dispatchWrap] = useReducer(
    resettableWrapReducer,
    initialWrapFlowState
  );

  // Set synchronously: before a runner exists, a second press would swap twice.
  const submitGuardRef = useRef(initialSubmitGuard);
  // The run this page shows. A cancelled run leaves it at once and only keeps its records.
  const runRef = useRef<ISwapRun | null>(null);
  const [isWaitingForPreviousRun, setIsWaitingForPreviousRun] = useState(false);
  const reviewRef = useRef(review);
  reviewRef.current = review;
  // Pinned once `submit` starts, so a later `review` change can't retarget an in-flight flow.
  const runKindRef = useRef<'swap' | 'wrap' | null>(null);
  // The payload last dispatched to the store, kept so a re-park can amend it (carrying a
  // recorded approval forward) instead of rebuilding it from settings that may have moved on.
  const parkedPayloadRef = useRef<ILedgerSwapPayload | null>(null);

  const activeAccount = useSelector(selectVaultActiveAccount);
  const activePublicKey = activeAccount?.publicKey;
  const isLedgerAccount = useSelector(selectIsActiveAccountFromLedger);
  const permissionWindowId = useSelector(selectLedgerNewWindowId);
  const activeNetworkSetting = useSelector(selectActiveNetworkSetting);
  const network = getCasperNetwork(activeNetworkSetting);
  const isCasper2Network = useSelector(selectIsCasper2Network);
  const slippage = useSelector(selectSwapSlippageSetting);
  const deadline = useSelector(selectSwapDeadlineSetting);

  // Also what a re-park's `isDeploy` comes from: the side that waits for a parked approval
  // cannot derive which kind of hash it is waiting on.
  const supportsTransactionV1 =
    isCasper2Network &&
    (isLedgerAccount
      ? activeAccount?.supports?.includes(
          CasperWalletSupports.signTransactionV1
        ) === true
      : true);

  // Mirrored into refs so the unmount cleanup can stay dependency-free.
  const permissionWindowIdRef = useRef(permissionWindowId);
  const isLedgerAccountRef = useRef(isLedgerAccount);
  permissionWindowIdRef.current = permissionWindowId;
  isLedgerAccountRef.current = isLedgerAccount;

  // Skipped while a permission window is open: that window owns the payload.
  const clearParkedPayload = useCallback(() => {
    parkedPayloadRef.current = null;

    if (isLedgerAccountRef.current && permissionWindowIdRef.current == null) {
      dispatchToMainStore(ledgerSwapPayloadChanged(null));
    }
  }, []);

  // The permission window retries from the stored payload, so a landed approval is dropped there
  // too; a retry on this page follows `forgetSentApproval` instead.
  const clearPendingApproval = useCallback(() => {
    const parked = parkedPayloadRef.current;

    if (parked?.kind !== 'swap' || parked.pendingApproval == null) {
      return;
    }

    const cleared = withoutPendingApproval(parked);
    parkedPayloadRef.current = cleared;

    if (permissionWindowIdRef.current == null) {
      dispatchToMainStore(
        ledgerSwapPayloadChanged(serializeLedgerSwapPayload(cleared))
      );
    }
  }, []);

  const updateSubmitGuard = useCallback((action: SubmitGuardAction) => {
    submitGuardRef.current = foldSubmitGuard(submitGuardRef.current, action);
  }, []);

  const cancelRun = useCallback(() => {
    runRef.current?.cancel();
    runRef.current = null;
    runKindRef.current = null;
    updateSubmitGuard({ type: 'release' });
    setIsWaitingForPreviousRun(false);
    dispatchSwap({ type: 'reset' });
    dispatchWrap({ type: 'reset' });
    clearParkedPayload();
  }, [clearParkedPayload, updateSubmitGuard]);

  useEffect(
    () => () => {
      reviewRef.current = null;
      cancelRun();
    },
    [cancelRun]
  );

  const reportFailure = useCallback(
    (error: unknown) => {
      updateSubmitGuard({ type: 'release' });

      // The Ledger views render their own failures; reporting one here would double up.
      if (isLedgerFailure(error)) {
        clearPendingApproval();
      } else {
        const { header, content } = getTransactionErrorCopy(error, key =>
          t(key)
        );

        navigate(
          ErrorPath,
          createErrorLocationState({
            errorHeaderText: header,
            errorContentText: content,
            errorPrimaryButtonLabel: t('Close'),
            errorRedirectPath: RouterPath.Home
          })
        );
      }
    },
    [clearPendingApproval, navigate, t, updateSubmitGuard]
  );

  // Runs for a cancelled run too, whose transactions may already be on their way.
  const recordOutcome = useCallback(
    (
      run: ISwapRun,
      outcome: SwapFlowOutcome,
      carriedApprovalHash: string | undefined
    ) => {
      switch (outcome.kind) {
        case 'sent':
          run.markBroadcast();

          // Every leg is the user's own transaction, so all of them belong in Activity — a
          // carried approval is already there, and already remembered.
          if (outcome.hash !== carriedApprovalHash) {
            dispatchToMainStore(
              accountPendingDeployHashesChanged(outcome.hash)
            );
          }

          if (outcome.isSubmitted) {
            forgetSentApproval(run.target);

            if (run.isCancelled()) {
              rememberUnseenRun(run.target, {
                kind: 'sent',
                hash: outcome.hash,
                isDeploy: !supportsTransactionV1
              });
            }
          } else if (outcome.hash !== carriedApprovalHash) {
            rememberSentApproval(run.target, {
              hash: outcome.hash,
              isDeploy: !supportsTransactionV1
            });
          }

          break;

        case 'cancelled':
        case 'failed':
          run.settle();

          break;

        default:
          break;
      }
    },
    [supportsTransactionV1]
  );

  const applyOutcome = useCallback(
    (
      run: ISwapRun,
      outcome: SwapFlowOutcome,
      carriedApproval: ISentApproval | undefined
    ) => {
      if (runRef.current !== run) {
        // Cancelled too late to stop the swap, so its own review must not be sent again.
        if (
          outcome.kind === 'sent' &&
          outcome.isSubmitted &&
          submitGuardRef.current.review === run.review
        ) {
          updateSubmitGuard({ type: 'outcome', outcome });

          if (runRef.current == null && reviewRef.current === run.review) {
            takeUnseenRun(run.target);
            onSubmitted();
          }
        }

        return;
      }

      updateSubmitGuard({ type: 'outcome', outcome });

      switch (outcome.kind) {
        case 'sent': {
          if (outcome.isSubmitted) {
            clearParkedPayload();
            onSubmitted();

            break;
          }

          const { trade } = run.target;

          if (
            !isParkedFor(
              parkedPayloadRef.current,
              trade.kind === 'swap' ? trade : null
            )
          ) {
            break;
          }

          // The approval leg re-parks, carrying its hash so a device interruption before the
          // swap leg waits for it instead of paying for a second one.
          const nextParked = resolveParkedSwapPayload(
            outcome,
            parkedPayloadRef.current,
            outcome.hash === carriedApproval?.hash
              ? carriedApproval.isDeploy
              : !supportsTransactionV1
          );

          if (nextParked !== undefined) {
            parkedPayloadRef.current = nextParked;

            dispatchToMainStore(
              ledgerSwapPayloadChanged(
                nextParked == null
                  ? null
                  : serializeLedgerSwapPayload(nextParked)
              )
            );
          }

          break;
        }

        case 'ledger':
          onLedgerStep();

          break;

        case 'cancelled':
          if (
            resolveCancelReaction(submitGuardRef.current.hasSubmitted) ===
            'ignore'
          ) {
            break;
          }

          // The guard has re-armed the CTA; the retry re-parks via the page.
          clearParkedPayload();

          break;

        case 'failed':
          reportFailure(outcome.error);

          break;

        default:
          break;
      }
    },
    [
      clearParkedPayload,
      onLedgerStep,
      onSubmitted,
      reportFailure,
      supportsTransactionV1,
      updateSubmitGuard
    ]
  );

  const reportUnconfirmedRun = useCallback(() => {
    navigate(
      ErrorPath,
      createErrorLocationState({
        errorHeaderText: t('We couldn’t confirm your previous transaction'),
        errorContentText: t(
          'It may have been sent. Check Activity and the block explorer before you try again.'
        ),
        errorPrimaryButtonLabel: t('Close'),
        errorRedirectPath: RouterPath.Home
      })
    );
  }, [navigate, t]);

  const target = useMemo((): ISwapRunTarget | null => {
    if (review == null || activePublicKey == null) {
      return null;
    }

    return {
      publicKey: activePublicKey,
      network,
      trade:
        review.kind === 'swap'
          ? { kind: 'swap', trade: review.trade, slippage }
          : {
              kind: 'wrap',
              direction: review.direction,
              rawAmount: review.rawAmount
            }
    };
  }, [activePublicKey, network, review, slippage]);

  const parkLedgerPayload = useCallback(async () => {
    if (!isLedgerAccount || review == null || target == null) {
      return;
    }

    // A resumed attempt at the same swap carries forward the approval it already recorded.
    const pendingApproval = recallSentApproval(target);

    // Snapshots the slippage and deadline in force now, not what the settings sheet holds later.
    const payload: ILedgerSwapPayload =
      review.kind === 'wrap'
        ? {
            kind: 'wrap',
            direction: review.direction,
            rawAmount: review.rawAmount
          }
        : {
            kind: 'swap',
            trade: review.trade,
            slippage,
            deadline,
            ...(pendingApproval ? { pendingApproval } : {})
          };

    parkedPayloadRef.current = payload;

    await dispatchToMainStore(
      ledgerSwapPayloadChanged(serializeLedgerSwapPayload(payload))
    );
  }, [deadline, isLedgerAccount, review, slippage, target]);

  const submit = useCallback(async () => {
    if (
      !canSubmit(submitGuardRef.current, review) ||
      review == null ||
      // Cleared on unmount: a Ledger press still being prepared can land after the page is left.
      reviewRef.current == null ||
      activeAccount == null ||
      target == null
    ) {
      return;
    }

    updateSubmitGuard({ type: 'start', review });

    const { run, previous } = openSwapRun(target, review, isLedgerAccount);
    runRef.current = run;

    try {
      if (previous != null) {
        if (isLedgerAccount) {
          onLedgerStep();
        }

        setIsWaitingForPreviousRun(true);

        for (
          let blocking: ISwapRun | null = previous;
          blocking != null;
          blocking = findBlockingRun(run, isLedgerAccount)
        ) {
          await blocking.settled;

          if (run.isCancelled()) {
            return;
          }
        }

        setIsWaitingForPreviousRun(false);
      }

      let unseen = takeUnseenRun(target);

      // A swap that went out and reverted is no success to show: it is sent again instead.
      if (unseen?.kind === 'sent') {
        const lookup = new AbortController();
        run.onCancel(() => lookup.abort());
        setIsWaitingForPreviousRun(true);

        const hasFailed = await hasFailedOnChain(
          { hash: unseen.hash, isDeploy: unseen.isDeploy, network },
          lookup.signal
        );

        if (run.isCancelled()) {
          rememberUnseenRun(target, unseen);

          return;
        }

        setIsWaitingForPreviousRun(false);

        if (hasFailed) {
          unseen = undefined;
        }
      }

      if (unseen != null) {
        clearParkedPayload();

        if (unseen.kind === 'sent') {
          updateSubmitGuard({
            type: 'outcome',
            outcome: { kind: 'sent', hash: unseen.hash, isSubmitted: true }
          });
          onSubmitted();
        } else {
          reportUnconfirmedRun();
        }

        return;
      }

      let signer: ICasperSigner;

      if (isLedgerAccount) {
        onLedgerStep();

        signer = createLedgerSigner({
          service: ledger,
          publicKeyHex: activeAccount.publicKey,
          derivationIndex: activeAccount.derivationIndex,
          supportsTransactionV1Cb: changeActiveAccountSupportsWithEvent
        });
      } else {
        const secretKey = await fetchAccountSecretKey(activeAccount.name);

        if (run.isCancelled()) {
          return;
        }

        if (!secretKey) {
          navigate(
            ErrorPath,
            createErrorLocationState({
              errorHeaderText: t(ErrorMessages.common.UNKNOWN_ERROR.message),
              errorContentText: t(
                ErrorMessages.common.UNKNOWN_ERROR.description
              ),
              errorPrimaryButtonLabel: t('Close'),
              errorRedirectPath: RouterPath.Home
            })
          );

          return;
        }

        const keys = createAsymmetricKeys(activeAccount.publicKey, secretKey);

        if (!keys.secretKey) {
          throw new Error('Missing secret key');
        }

        signer = createPrivateKeySigner({
          publicKeyHex: activeAccount.publicKey,
          secretKeyBase64: Conversions.encodeBase64(keys.secretKey.toBytes())
        });
      }

      const deps: ISwapFlowDeps = {
        network,
        publicKey: activeAccount.publicKey,
        signer: createCancellableSigner(
          signer,
          run.isCancelled,
          run.markSigned
        ),
        // Core drops the error of a cancelled leg, so a lost broadcast is caught here.
        isCancellationError: error => {
          if (!run.isCancelled()) {
            return isLedgerSignatureCancelled(error);
          }

          if (isNodeRejection(error)) {
            run.markRefused();
          } else if (run.isAwaitingBroadcast()) {
            rememberUnseenRun(target, { kind: 'unknown' });
          }

          return true;
        },
        supportsTransactionV1,
        dexContractRepository,
        casperTransactionsRepository,
        transactionStatusRepository: approvalAwareStatusRepository,
        // Merged into the flow's events$ so device prompts interleave with its progress.
        ...(isLedgerAccount ? { ledgerEvents$: ledger.ledgerEvents$ } : {})
      };

      runKindRef.current = review.kind;

      if (review.kind === 'wrap') {
        const runner = createWrapFlowRunner(deps);
        const handle = runner.start({
          direction: review.direction,
          rawAmount: review.rawAmount,
          awaitSettlement: false
        });
        run.onCancel(() => handle.cancel());

        handle.events$.subscribe(event => {
          const outcome = resolveWrapFlowOutcome(event);

          if (runRef.current === run) {
            dispatchWrap(event);
          }

          recordOutcome(run, outcome, undefined);
          applyOutcome(run, outcome, undefined);
        });

        // Awaited so this call spans the flow: a Ledger resume keys off the outstanding action.
        await handle.done.catch(() => undefined);
      } else {
        const runner = createSwapFlowRunner(deps);
        const pendingApproval = recallSentApproval(target);
        const handle = runner.start(
          toStartSwapFlowParams({
            kind: 'swap',
            trade: review.trade,
            slippage,
            deadline,
            ...(pendingApproval ? { pendingApproval } : {})
          })
        );

        run.onCancel(() => handle.cancel());

        let approvalHash: string | undefined;

        // Never unsubscribed: what a cancelled run already sent must still be recorded.
        handle.events$.subscribe(event => {
          const outcome = resolveSwapFlowOutcome(event);

          if (runRef.current === run) {
            dispatchSwap(event);
          }

          const hasSwapLegEnded =
            (event.type === 'failed' || event.type === 'cancelled') &&
            event.leg === 'swap';

          // A declined or abandoned swap leg keeps the approval: only the allowance check, which
          // reads "required" when it cannot answer, would stand in for it.
          if (event.type === 'approval:sent') {
            approvalHash = event.hash;
          } else if (
            approvalHash != null &&
            event.type === 'failed' &&
            event.leg === 'swap'
          ) {
            forgetSettledApproval(approvalHash);
          }

          // Signed and unanswered, so the swap may be out and spending the allowance.
          if (
            hasSwapLegEnded &&
            run.isAwaitingBroadcast() &&
            !(event.type === 'failed' && isNodeRejection(event.error))
          ) {
            forgetSentApproval(target);
          }

          recordOutcome(run, outcome, pendingApproval?.hash);
          applyOutcome(run, outcome, pendingApproval);
        });

        await handle.done.catch(() => undefined);
      }
    } catch (error) {
      if (run.isCancelled()) {
        return;
      }

      // The Ledger views render their own failures, and the hook that would run this handler
      // for a Ledger account swallows what it throws — so this must leave by the same door.
      if (isLedgerFailure(error)) {
        throw error;
      }

      const { header, content } = getTransactionErrorCopy(error, key => t(key));

      navigate(
        ErrorPath,
        createErrorLocationState({
          errorHeaderText: header,
          errorContentText: content,
          errorPrimaryButtonLabel: t('Close'),
          errorRedirectPath: RouterPath.Home
        })
      );
    } finally {
      // A cancelled run must not release the guard of the run that replaced it.
      if (runRef.current === run) {
        updateSubmitGuard({ type: 'release' });
      }

      run.settle();
    }
  }, [
    activeAccount,
    applyOutcome,
    changeActiveAccountSupportsWithEvent,
    clearParkedPayload,
    deadline,
    isLedgerAccount,
    navigate,
    network,
    onLedgerStep,
    onSubmitted,
    recordOutcome,
    reportUnconfirmedRun,
    review,
    slippage,
    supportsTransactionV1,
    t,
    target,
    updateSubmitGuard
  ]);

  const runKind = runKindRef.current ?? review?.kind ?? 'swap';

  const flowState: SwapSubmitState =
    runKind === 'wrap'
      ? { kind: 'wrap', state: wrapState }
      : { kind: 'swap', state: swapState };

  const isProcessing =
    isWaitingForPreviousRun || flowState.state.step === 'signing';

  const isSubmitted = isSubmitLocked(submitGuardRef.current, review);

  return {
    submit,
    parkLedgerPayload,
    cancelRun,
    flowState,
    isProcessing,
    isSubmitted,
    isWaitingForPreviousRun
  };
};
