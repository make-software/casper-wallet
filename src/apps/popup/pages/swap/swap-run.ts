import {
  CasperNetwork,
  ICasperSigner,
  WrapDirection,
  calculateApprovalAmount,
  calculateMaxAmountWithSlippage
} from 'casper-wallet-core';

import { SwapTerms, isSameSwapTerms } from './swap-repark';
import { ISwapReviewData } from './types';

type SwapRunTrade =
  | ({ kind: 'swap' } & SwapTerms)
  | { kind: 'wrap'; direction: WrapDirection; rawAmount: string };

/** Who swaps what, and where: decides whether two runs would send the same thing. */
export interface ISwapRunTarget {
  publicKey: string;
  network: CasperNetwork;
  trade: SwapRunTrade;
}

export interface ISentApproval {
  hash: string;
  isDeploy: boolean;
}

/** How a swap or wrap the user left ended, as far as no page has told them. */
export type UnseenRunOutcome =
  { kind: 'sent'; hash: string; isDeploy: boolean } | { kind: 'unknown' };

export interface ISwapRun {
  readonly target: ISwapRunTarget;
  /** The review the run was started for. */
  readonly review: ISwapReviewData;
  /** Resolves once the run can send nothing more. */
  readonly settled: Promise<void>;
  settle: () => void;
  /** Stops everything not yet broadcast; a transaction already on its way still goes out. */
  cancel: () => void;
  isCancelled: () => boolean;
  /** `stop` runs on cancel, at once when the run is already cancelled. */
  onCancel: (stop: () => void) => void;
  /** A signature was released, so the node may get the transaction. */
  markSigned: () => void;
  /** The node took the signed transaction. */
  markBroadcast: () => void;
  /** The node refused the signed transaction, so it is not on its way. */
  markRefused: () => void;
  isAwaitingBroadcast: () => boolean;
  /** Stays true once any leg was signed. */
  hasSigned: () => boolean;
}

// Module scope outlives the swap page and dies with the popup document, as the runs do.
// Oldest first.
let openRuns: ISwapRun[] = [];
// One approval per allowance, the one sent last: it replaces the earlier one on chain. Each
// swap that approval covers has an entry, with the amount the approval grants.
let sentApprovals: {
  target: ISwapRunTarget;
  approval: ISentApproval;
  approvedAmount: string;
}[] = [];
let unseenRuns: { target: ISwapRunTarget; outcome: UnseenRunOutcome }[] = [];

export const isSameSwapRunTarget = (
  a: ISwapRunTarget,
  b: ISwapRunTarget
): boolean => {
  if (a.publicKey !== b.publicKey || a.network !== b.network) {
    return false;
  }

  if (a.trade.kind === 'swap' && b.trade.kind === 'swap') {
    return isSameSwapTerms(a.trade, b.trade);
  }

  return (
    a.trade.kind === 'wrap' &&
    b.trade.kind === 'wrap' &&
    a.trade.direction === b.trade.direction &&
    a.trade.rawAmount === b.trade.rawAmount
  );
};

// Cancelled before any signature, so it can broadcast nothing; the device may still show its prompt.
const isAbandoned = (run: ISwapRun): boolean =>
  run.isCancelled() && !run.hasSigned();

/**
 * The run `run` must wait for before it sends: one that may still send, or for a `usesDevice`
 * run also one that may still hold the device.
 */
export const findBlockingRun = (
  run: ISwapRun,
  usesDevice: boolean
): ISwapRun | null => {
  const index = openRuns.indexOf(run);
  const earlier = index < 0 ? openRuns : openRuns.slice(0, index);

  return (
    [...earlier].reverse().find(other => usesDevice || !isAbandoned(other)) ??
    null
  );
};

/** Registers a run. `previous` is what `findBlockingRun` says the caller must wait for. */
export const openSwapRun = (
  target: ISwapRunTarget,
  review: ISwapReviewData,
  usesDevice = false
): { run: ISwapRun; previous: ISwapRun | null } => {
  let isCancelled = false;
  let hasSigned = false;
  let isAwaitingBroadcast = false;
  let stopRun: (() => void) | null = null;
  let resolveSettled: () => void = () => undefined;
  const settled = new Promise<void>(resolve => {
    resolveSettled = resolve;
  });

  const run: ISwapRun = {
    target,
    review,
    settled,
    settle: () => {
      const index = openRuns.indexOf(run);

      // A run sends only after what it waited for is done; one it skipped may hold the device.
      if (index >= 0) {
        openRuns = openRuns.filter(
          (other, i) => i > index || (i < index && isAbandoned(other))
        );
      }

      resolveSettled();
    },
    cancel: () => {
      isCancelled = true;
      stopRun?.();
    },
    isCancelled: () => isCancelled,
    onCancel: stop => {
      stopRun = stop;

      if (isCancelled) {
        stop();
      }
    },
    markSigned: () => {
      hasSigned = true;
      isAwaitingBroadcast = true;
    },
    markBroadcast: () => {
      isAwaitingBroadcast = false;
    },
    markRefused: () => {
      isAwaitingBroadcast = false;
    },
    isAwaitingBroadcast: () => isAwaitingBroadcast,
    hasSigned: () => hasSigned
  };

  openRuns.push(run);

  return { run, previous: findBlockingRun(run, usesDevice) };
};

const isSameAllowance = (a: ISwapRunTarget, b: ISwapRunTarget): boolean =>
  a.publicKey === b.publicKey &&
  a.network === b.network &&
  a.trade.kind === 'swap' &&
  b.trade.kind === 'swap' &&
  a.trade.trade.firstToken.id === b.trade.trade.firstToken.id;

// Both as core computes them for the allowance check and the approval.
const requiredAmount = ({ trade }: ISwapRunTarget): string =>
  trade.kind === 'swap'
    ? calculateMaxAmountWithSlippage(
        trade.trade.firstToken.amountRaw,
        trade.slippage
      )
    : '0';

const coversAmount = (approvedAmount: string, next: ISwapRunTarget) =>
  BigInt(requiredAmount(next)) <= BigInt(approvedAmount);

/** Swaps the new approval also covers wait for it from now on; the others need their own. */
export const rememberSentApproval = (
  target: ISwapRunTarget,
  approval: ISentApproval
): void => {
  const approvedAmount = calculateApprovalAmount(requiredAmount(target));
  const others = sentApprovals.filter(
    entry => !isSameSwapRunTarget(entry.target, target)
  );

  sentApprovals = [
    ...others
      .filter(
        entry =>
          !isSameAllowance(entry.target, target) ||
          coversAmount(approvedAmount, entry.target)
      )
      .map(entry =>
        isSameAllowance(entry.target, target)
          ? { ...entry, approval, approvedAmount }
          : entry
      ),
    { target, approval, approvedAmount }
  ];
};

/**
 * The approval a new attempt at `target` must wait for instead of paying for a second one.
 * Accepted limit: an allowance spent outside this popup document is not noticed.
 */
export const recallSentApproval = (
  target: ISwapRunTarget
): ISentApproval | undefined =>
  sentApprovals.find(
    entry =>
      isSameSwapRunTarget(entry.target, target) &&
      coversAmount(entry.approvedAmount, target)
  )?.approval;

/**
 * Must run whenever a swap goes out or may have: it spends the allowance, and waiting for the
 * same approval again would send the next swap without one. Without a `target`, forgets every
 * approval.
 */
export const forgetSentApproval = (target?: ISwapRunTarget): void => {
  sentApprovals =
    target == null
      ? []
      : sentApprovals.filter(entry => !isSameAllowance(entry.target, target));
};

/**
 * For an approval that failed or expired, or whose own swap failed: the allowance check
 * decides from then on.
 */
export const forgetSettledApproval = (hash: string): void => {
  sentApprovals = sentApprovals.filter(entry => entry.approval.hash !== hash);
};

/** Takes the record out: the user is told about a run once. */
export const takeUnseenRun = (
  target: ISwapRunTarget
): UnseenRunOutcome | undefined => {
  const found = unseenRuns.find(entry =>
    isSameSwapRunTarget(entry.target, target)
  );
  unseenRuns = unseenRuns.filter(entry => entry !== found);

  return found?.outcome;
};

export const rememberUnseenRun = (
  target: ISwapRunTarget,
  outcome: UnseenRunOutcome
): void => {
  takeUnseenRun(target);
  unseenRuns.push({ target, outcome });
};

/**
 * Core checks for a cancel only before it signs and after it broadcasts, so the signer refuses
 * in between. A Ledger prompt cannot be withdrawn; confirming it after a cancel sends nothing.
 */
export const createCancellableSigner = (
  signer: ICasperSigner,
  isCancelled: () => boolean,
  onSigned?: () => void
): ICasperSigner => {
  const unlessCancelled = async <T>(sign: () => Promise<T>): Promise<T> => {
    const refuseIfCancelled = () => {
      if (isCancelled()) {
        throw new Error('The swap was cancelled');
      }
    };

    refuseIfCancelled();
    const signed = await sign();
    refuseIfCancelled();
    onSigned?.();

    return signed;
  };

  return {
    publicKeyHex: signer.publicKeyHex,
    signTransaction: tx => unlessCancelled(() => signer.signTransaction(tx)),
    getSignedTransaction: (tx, options) =>
      unlessCancelled(() => signer.getSignedTransaction(tx, options)),
    signMessage: message => unlessCancelled(() => signer.signMessage(message))
  };
};
