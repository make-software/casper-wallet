import { SwapFlowEvent, WrapFlowEvent } from 'casper-wallet-core';

/**
 * What a view must do about one event of a running swap or wrap flow. `sent` carries
 * `isSubmitted` because a swap has two `*:sent` events and only the second one went out.
 */
export type SwapFlowOutcome =
  | { kind: 'progress' }
  | { kind: 'ledger' }
  | { kind: 'sent'; hash: string; isSubmitted: boolean }
  | { kind: 'cancelled' }
  | { kind: 'failed'; error: unknown };

export const resolveSwapFlowOutcome = (
  event: SwapFlowEvent
): SwapFlowOutcome => {
  switch (event.type) {
    case 'approval:sent':
      return { kind: 'sent', hash: event.hash, isSubmitted: false };
    case 'swap:sent':
      return { kind: 'sent', hash: event.hash, isSubmitted: true };
    case 'ledger':
      return { kind: 'ledger' };
    case 'cancelled':
      return { kind: 'cancelled' };
    case 'failed':
      return { kind: 'failed', error: event.error };
    default:
      return { kind: 'progress' };
  }
};

/** See {@link resolveSwapFlowOutcome} — the wrap flow's single leg is judged the same way. */
export const resolveWrapFlowOutcome = (
  event: WrapFlowEvent
): SwapFlowOutcome => {
  switch (event.type) {
    case 'wrap:sent':
      return { kind: 'sent', hash: event.hash, isSubmitted: true };
    case 'ledger':
      return { kind: 'ledger' };
    case 'cancelled':
      return { kind: 'cancelled' };
    case 'failed':
      return { kind: 'failed', error: event.error };
    default:
      return { kind: 'progress' };
  }
};

/** Whether a `cancelled` outcome may re-arm the submit button. */
export const resolveCancelReaction = (
  hasSubmitted: boolean
): 'rearm' | 'ignore' => (hasSubmitted ? 'ignore' : 'rearm');

/** Whether a swap or wrap may be submitted, folded from the runs the page has started. */
export interface ISubmitGuard {
  isRunning: boolean;
  hasSubmitted: boolean;
  /** The review the latest run was started for. */
  review: unknown;
}

export type SubmitGuardAction =
  | { type: 'start'; review: unknown }
  | { type: 'outcome'; outcome: SwapFlowOutcome }
  | { type: 'release' };

export const initialSubmitGuard: ISubmitGuard = {
  isRunning: false,
  hasSubmitted: false,
  review: null
};

export const foldSubmitGuard = (
  guard: ISubmitGuard,
  action: SubmitGuardAction
): ISubmitGuard => {
  switch (action.type) {
    case 'start':
      return { isRunning: true, hasSubmitted: false, review: action.review };
    case 'release':
      return { ...guard, isRunning: false };
    default:
      if (action.outcome.kind === 'sent' && action.outcome.isSubmitted) {
        return { ...guard, hasSubmitted: true };
      }

      return action.outcome.kind === 'cancelled' &&
        resolveCancelReaction(guard.hasSubmitted) === 'rearm'
        ? { ...guard, isRunning: false }
        : guard;
  }
};

/** A reviewed trade that went out stays locked; only a new review may be submitted. */
export const isSubmitLocked = (guard: ISubmitGuard, review: unknown): boolean =>
  guard.hasSubmitted && guard.review === review;

export const canSubmit = (guard: ISubmitGuard, review: unknown): boolean =>
  !guard.isRunning && !isSubmitLocked(guard, review);
