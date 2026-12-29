import { SwapQuoteType } from 'casper-wallet-core';

import { SwapFlowOutcome } from './flow-events';
import { ILedgerSwapPayload } from './ledger-trade';

type ParkedSwap = Extract<ILedgerSwapPayload, { kind: 'swap' }>;

/** What decides whether an approval already sent still covers a swap. */
export type SwapTerms = Pick<ParkedSwap, 'trade' | 'slippage'>;

/** The amount the user typed: the other one follows the quote and moves with every requote. */
const typedAmountRaw = ({ trade }: SwapTerms): string =>
  trade.quoteType === SwapQuoteType.ExactOut
    ? trade.secondToken.amountRaw
    : trade.firstToken.amountRaw;

/**
 * Whether `a` and `b` ask for the same swap. Native CSPR carries WCSPR's package hash, so the
 * tokens are told apart by `id` too.
 */
export const isSameSwapTerms = (a: SwapTerms, b: SwapTerms): boolean =>
  a.slippage === b.slippage &&
  a.trade.quoteType === b.trade.quoteType &&
  a.trade.firstToken.id === b.trade.firstToken.id &&
  a.trade.firstToken.packageHash === b.trade.firstToken.packageHash &&
  a.trade.secondToken.id === b.trade.secondToken.id &&
  a.trade.secondToken.packageHash === b.trade.secondToken.packageHash &&
  typedAmountRaw(a) === typedAmountRaw(b);

/** Whether what is parked is the swap `terms` describe. */
export const isParkedFor = (
  parked: ILedgerSwapPayload | null,
  terms: SwapTerms | null
): parked is ParkedSwap =>
  parked?.kind === 'swap' && terms != null && isSameSwapTerms(parked, terms);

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
