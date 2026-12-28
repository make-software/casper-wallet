import { SwapFlowOutcome } from './flow-events';
import { ILedgerSwapPayload } from './ledger-trade';

type ParkedSwap = Extract<ILedgerSwapPayload, { kind: 'swap' }>;

/** What decides whether an approval already sent still covers a swap. */
export type SwapTerms = Pick<ParkedSwap, 'trade' | 'slippage'>;

/**
 * Whether an approval sent for `a` covers `b`. The quoted receive amount and the route are left
 * out: they move with every requote, and an approval covers neither.
 */
export const isSameSwapTerms = (a: SwapTerms, b: SwapTerms): boolean =>
  a.slippage === b.slippage &&
  a.trade.firstToken.packageHash === b.trade.firstToken.packageHash &&
  a.trade.firstToken.amountRaw === b.trade.firstToken.amountRaw &&
  a.trade.secondToken.packageHash === b.trade.secondToken.packageHash;

/** Whether what is parked is the swap `terms` describe. */
export const isParkedFor = (
  parked: ILedgerSwapPayload | null,
  terms: SwapTerms | null
): parked is ParkedSwap =>
  parked?.kind === 'swap' && terms != null && isSameSwapTerms(parked, terms);

/** The approval a new attempt at `terms` must wait for instead of paying for a second one. */
export const resolveApprovalToCarry = (
  parked: ILedgerSwapPayload | null,
  terms: SwapTerms
): ParkedSwap['pendingApproval'] =>
  isParkedFor(parked, terms) ? parked.pendingApproval : undefined;

export const withoutPendingApproval = (
  payload: ILedgerSwapPayload
): ILedgerSwapPayload => {
  if (payload.kind !== 'swap') {
    return payload;
  }

  const { kind, trade, slippage, deadline } = payload;

  return { kind, trade, slippage, deadline };
};

/**
 * What the parked Ledger swap payload should become after a flow outcome, given what is
 * currently parked. Only the approval leg re-parks, carrying its hash so a re-hydrated retry
 * waits for it rather than paying for a second one. `null` clears the park; `undefined` leaves
 * it as is.
 */
export const resolveParkedSwapPayload = (
  outcome: SwapFlowOutcome,
  parked: ILedgerSwapPayload | null,
  isDeploy: boolean
): ILedgerSwapPayload | null | undefined => {
  if (outcome.kind === 'cancelled') {
    return null;
  }

  if (outcome.kind !== 'sent') {
    return undefined;
  }

  if (outcome.isSubmitted) {
    return null;
  }

  if (parked?.kind !== 'swap') {
    return undefined;
  }

  return {
    ...parked,
    pendingApproval: { hash: outcome.hash, isDeploy }
  };
};
