import { LedgerEventStatus, SwapFlowEvent } from 'casper-wallet-core';

import {
  resolveCancelReaction,
  resolveSwapFlowOutcome,
  resolveWrapFlowOutcome
} from '@popup/pages/swap/flow-events';

describe('resolveSwapFlowOutcome', () => {
  it('records the approval leg without entering success', () => {
    expect(
      resolveSwapFlowOutcome({ type: 'approval:sent', hash: 'ab' })
    ).toEqual({ kind: 'sent', hash: 'ab', isSubmitted: false });
  });

  it('enters success only once the swap leg is accepted by a node', () => {
    expect(resolveSwapFlowOutcome({ type: 'swap:sent', hash: 'cd' })).toEqual({
      kind: 'sent',
      hash: 'cd',
      isSubmitted: true
    });
  });

  it('carries the error of a failed leg', () => {
    const error = new Error('boom');

    expect(
      resolveSwapFlowOutcome({ type: 'failed', leg: 'swap', error })
    ).toEqual({ kind: 'failed', error });
  });

  it('reports a cancelled leg as cancelled, never as a failure', () => {
    expect(
      resolveSwapFlowOutcome({ type: 'cancelled', leg: 'approval' })
    ).toEqual({ kind: 'cancelled' });
  });

  it('reports a device prompt separately from progress', () => {
    expect(
      resolveSwapFlowOutcome({
        type: 'ledger',
        event: { status: LedgerEventStatus.SignatureRequestedToUser }
      })
    ).toEqual({ kind: 'ledger' });
  });

  it.each([
    ['approval:checking'],
    ['approval:not-required'],
    ['approval:signing'],
    ['approval:confirmed'],
    ['swap:signing']
  ] as const)('treats %s as progress with nothing to do', type => {
    expect(resolveSwapFlowOutcome({ type })).toEqual({ kind: 'progress' });
  });
});

describe('resolveWrapFlowOutcome', () => {
  it('enters success once the single leg is accepted by a node', () => {
    expect(resolveWrapFlowOutcome({ type: 'wrap:sent', hash: 'ef' })).toEqual({
      kind: 'sent',
      hash: 'ef',
      isSubmitted: true
    });
  });

  it('carries the error of a failed wrap', () => {
    const error = new Error('boom');

    expect(resolveWrapFlowOutcome({ type: 'failed', error })).toEqual({
      kind: 'failed',
      error
    });
  });

  it('reports a cancelled wrap as cancelled, never as a failure', () => {
    expect(resolveWrapFlowOutcome({ type: 'cancelled' })).toEqual({
      kind: 'cancelled'
    });
  });

  it('treats signing as progress with nothing to do', () => {
    expect(resolveWrapFlowOutcome({ type: 'wrap:signing' })).toEqual({
      kind: 'progress'
    });
  });
});

describe('resolveCancelReaction', () => {
  const hasSubmittedAfter = (events: SwapFlowEvent[]) =>
    events.some(e => {
      const outcome = resolveSwapFlowOutcome(e);

      return outcome.kind === 'sent' && outcome.isSubmitted;
    });

  it('re-arms when cancelled before anything was sent', () => {
    const events: SwapFlowEvent[] = [{ type: 'cancelled', leg: 'approval' }];

    expect(resolveCancelReaction(hasSubmittedAfter(events))).toBe('rearm');
  });

  it('ignores a cancel that follows the swap leg being sent', () => {
    const events: SwapFlowEvent[] = [
      { type: 'swap:sent', hash: 'cd' },
      { type: 'cancelled', leg: 'swap' }
    ];

    expect(resolveCancelReaction(hasSubmittedAfter(events))).toBe('ignore');
  });

  it('re-arms when only the approval was sent', () => {
    const events: SwapFlowEvent[] = [
      { type: 'approval:sent', hash: 'ab' },
      { type: 'cancelled', leg: 'swap' }
    ];

    expect(resolveCancelReaction(hasSubmittedAfter(events))).toBe('rearm');
  });
});
