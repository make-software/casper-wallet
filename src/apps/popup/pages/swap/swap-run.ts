import {
  CasperNetwork,
  ICasperSigner,
  WrapDirection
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
  markSent: () => void;
  /** Whether the swap or wrap itself, not just its approval, went out. */
  isSent: () => boolean;
}

// Module scope outlives the swap page and dies with the popup document, as the runs do.
let latestRun: ISwapRun | null = null;
let sentApproval: { target: ISwapRunTarget; approval: ISentApproval } | null =
  null;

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

/** Registers a run. `previous` is one that may still send, so the caller must wait for it. */
export const openSwapRun = (
  target: ISwapRunTarget,
  review: ISwapReviewData
): { run: ISwapRun; previous: ISwapRun | null } => {
  const previous = latestRun;
  let isCancelled = false;
  let isSent = false;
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
      if (latestRun === run) {
        latestRun = null;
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
    markSent: () => {
      isSent = true;
    },
    isSent: () => isSent
  };

  latestRun = run;

  return { run, previous };
};

export const rememberSentApproval = (
  target: ISwapRunTarget,
  approval: ISentApproval
): void => {
  sentApproval = { target, approval };
};

/** The approval a new attempt at `target` must wait for instead of paying for a second one. */
export const recallSentApproval = (
  target: ISwapRunTarget
): ISentApproval | undefined =>
  sentApproval != null && isSameSwapRunTarget(sentApproval.target, target)
    ? sentApproval.approval
    : undefined;

/**
 * Must run whenever a swap goes out: it spends the allowance, and waiting for the same approval
 * again would send the next swap without one.
 */
export const forgetSentApproval = (): void => {
  sentApproval = null;
};

/**
 * Core checks for a cancel only before it signs and after it broadcasts, so the signer refuses
 * in between. A Ledger prompt cannot be withdrawn; confirming it after a cancel sends nothing.
 */
export const createCancellableSigner = (
  signer: ICasperSigner,
  isCancelled: () => boolean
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
