import { LedgerEventStatus, SwapFlowEvent } from 'casper-wallet-core';

import {
  ISubmitGuard,
  SubmitGuardAction,
  canSubmit,
  foldSubmitGuard,
  initialSubmitGuard,
  isSubmitLocked,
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

const review = { id: 'reviewed' };

const foldActions = (actions: SubmitGuardAction[]): ISubmitGuard =>
  actions.reduce(foldSubmitGuard, initialSubmitGuard);

/** What the hook folds for one run: its start, then every event of the flow. */
const swapRun = (events: SwapFlowEvent[]): SubmitGuardAction[] => [
  { type: 'start', review },
  ...events.map(event => ({
    type: 'outcome' as const,
    outcome: resolveSwapFlowOutcome(event)
  }))
];

const wrapSent: SubmitGuardAction[] = [
  { type: 'start', review },
  {
    type: 'outcome',
    outcome: resolveWrapFlowOutcome({ type: 'wrap:sent', hash: 'ef' })
  }
];

describe('resolveCancelReaction', () => {
  const reactionAfter = (events: SwapFlowEvent[]) =>
    resolveCancelReaction(foldActions(swapRun(events)).hasSubmitted);

  it('re-arms when cancelled before anything was sent', () => {
    expect(reactionAfter([{ type: 'cancelled', leg: 'approval' }])).toBe(
      'rearm'
    );
  });

  it('ignores a cancel that follows the swap leg being sent', () => {
    expect(
      reactionAfter([
        { type: 'swap:sent', hash: 'cd' },
        { type: 'cancelled', leg: 'swap' }
      ])
    ).toBe('ignore');
  });

  it('re-arms when only the approval was sent', () => {
    expect(
      reactionAfter([
        { type: 'approval:sent', hash: 'ab' },
        { type: 'cancelled', leg: 'swap' }
      ])
    ).toBe('rearm');
  });
});

describe('foldSubmitGuard', () => {
  const cancelledAfterSwap = swapRun([
    { type: 'swap:sent', hash: 'cd' },
    { type: 'cancelled', leg: 'swap' }
  ]);

  it('allows a first submit', () => {
    expect(canSubmit(initialSubmitGuard, review)).toBe(true);
    expect(isSubmitLocked(initialSubmitGuard, review)).toBe(false);
  });

  it('refuses a second submit while a flow is running', () => {
    expect(canSubmit(foldActions(swapRun([])), review)).toBe(false);
  });

  it.each([
    ['a cancel', cancelledAfterSwap],
    ['the flow being done', [...cancelledAfterSwap, { type: 'release' }]],
    ['a wrap being done', [...wrapSent, { type: 'release' }]]
  ] as [string, SubmitGuardAction[]][])(
    'stays locked on a submitted review after %s',
    (_, actions) => {
      const guard = foldActions(actions);

      expect(canSubmit(guard, review)).toBe(false);
      expect(isSubmitLocked(guard, review)).toBe(true);
    }
  );

  it('re-arms on a cancel when only the approval was sent', () => {
    const guard = foldActions(
      swapRun([
        { type: 'approval:sent', hash: 'ab' },
        { type: 'cancelled', leg: 'swap' }
      ])
    );

    expect(canSubmit(guard, review)).toBe(true);
    expect(isSubmitLocked(guard, review)).toBe(false);
  });

  it('re-arms once a flow that sent nothing is released', () => {
    const guard = foldActions([...swapRun([]), { type: 'release' }]);

    expect(canSubmit(guard, review)).toBe(true);
  });

  it('allows a newly reviewed trade after a submitted one', () => {
    const guard = foldActions([...wrapSent, { type: 'release' }]);

    expect(canSubmit(guard, { id: 'next' })).toBe(true);
    expect(isSubmitLocked(guard, { id: 'next' })).toBe(false);
  });
});
