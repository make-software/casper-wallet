import {
  LedgerError,
  LedgerEventStatus,
  initialSwapFlowState
} from 'casper-wallet-core';
import React, { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Subject, of } from 'rxjs';

import { dispatchToMainStore } from '@background/redux/utils';

import { CasperWalletSupports } from '@content/sdk-types';

import { forgetSentApproval, openSwapRun } from './swap-run';
import { ISwapReviewData } from './types';
import { ISwapSubmitApi, useSwapSubmit } from './use-swap-submit';

const mockStartSwap = jest.fn();
const mockStartWrap = jest.fn();
const mockNavigate = jest.fn();
const mockSelectSlippage = jest.fn(() => 1);
const mockAccountSupports = jest.fn((): string[] => []);

jest.mock('casper-wallet-core', () => ({
  ...jest.requireActual('casper-wallet-core'),
  createLedgerSigner: () => ({}),
  createSwapFlowRunner: () => ({ start: mockStartSwap }),
  createWrapFlowRunner: () => ({ start: mockStartWrap })
}));
jest.mock('react-redux', () => ({
  useSelector: (selector: () => unknown) => selector()
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));
jest.mock('@background/redux/ledger/selectors', () => ({
  selectLedgerNewWindowId: () => null
}));
jest.mock('@background/redux/settings/selectors', () => ({
  selectActiveNetworkSetting: () => 'Testnet',
  selectIsCasper2Network: () => true,
  selectSwapDeadlineSetting: () => 20,
  selectSwapSlippageSetting: () => mockSelectSlippage()
}));
// A Ledger account builds its signer synchronously, so `submit` reaches the runner in one tick.
jest.mock('@background/redux/vault/selectors', () => ({
  selectIsActiveAccountFromLedger: () => true,
  selectVaultActiveAccount: () => ({
    publicKey: 'public-key',
    supports: mockAccountSupports()
  })
}));
jest.mock('@background/redux/utils', () => ({
  dispatchToMainStore: jest.fn()
}));
jest.mock('@background/handlers/vault-secrets', () => ({}));
jest.mock('@background/signing-repositories', () => ({}));
jest.mock('@popup/hooks/use-account-actions-with-events', () => ({
  useAccountManager: () => ({})
}));
jest.mock('@popup/router', () => ({
  RouterPath: {},
  useTypedNavigate: () => mockNavigate
}));
jest.mock('@libs/layout', () => ({
  ErrorPath: '/error',
  createErrorLocationState: (state: unknown) => state
}));
jest.mock('@libs/services/ledger', () => ({ ledger: {} }));

const swapReview = { kind: 'swap', trade: {} } as ISwapReviewData;
const wrapReview = {
  kind: 'wrap',
  direction: 'wrap',
  rawAmount: '1'
} as ISwapReviewData;

const renderHook = (
  review: ISwapReviewData,
  onRender: (api: ISwapSubmitApi) => void = () => undefined
): ISwapSubmitApi => {
  let latest: ISwapSubmitApi | undefined;

  const Probe = () => {
    latest = useSwapSubmit({
      review,
      onSubmitted: () => undefined,
      onLedgerStep: () => undefined
    });
    onRender(latest);

    return null;
  };

  renderToStaticMarkup(<Probe />);

  return latest!;
};

describe.each([
  ['swap', swapReview, mockStartSwap, { type: 'swap:sent', hash: 'cd' }],
  ['wrap', wrapReview, mockStartWrap, { type: 'wrap:sent', hash: 'ef' }]
] as const)('useSwapSubmit for a %s', (_, review, start, sent) => {
  beforeEach(() => {
    start.mockReset();
  });

  it('starts one flow for two presses', async () => {
    let finish: () => void = () => undefined;
    const done = new Promise<void>(resolve => {
      finish = resolve;
    });
    start.mockReturnValue({ events$: new Subject(), done });

    const { submit } = renderHook(review);
    const presses = [submit(), submit()];

    expect(start).toHaveBeenCalledTimes(1);

    finish();
    await Promise.all(presses);
  });

  it('refuses the same review once its trade was sent and the flow is done', async () => {
    start.mockReturnValue({ events$: of(sent), done: Promise.resolve() });

    const { submit } = renderHook(review);
    await submit();
    await submit();

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('allows a retry once a flow that sent nothing is done', async () => {
    start.mockReturnValue({ events$: of(), done: Promise.resolve() });

    const { submit } = renderHook(review);
    await submit();
    await submit();

    expect(start).toHaveBeenCalledTimes(2);
  });

  it('allows a retry after a cancel while the flow is still open', () => {
    start.mockReturnValue({
      events$: of({ type: 'cancelled', leg: 'swap' }),
      done: new Promise(() => undefined)
    });

    const { submit } = renderHook(review);
    void submit();
    void submit();

    expect(start).toHaveBeenCalledTimes(2);
  });

  it('reports the review as submitted on the render that follows', () => {
    start.mockReturnValue({ events$: of(sent), done: Promise.resolve() });

    const reported: boolean[] = [];

    // Submitting during render makes the server renderer run the hook again with its refs kept.
    renderHook(review, ({ submit, isSubmitted }) => {
      reported.push(isSubmitted);

      if (reported.length === 1) {
        void submit();
      }
    });

    expect(reported).toEqual([false, true]);
  });
});

describe('useSwapSubmit approval carry-over', () => {
  const tradeReview = (payAmountRaw: string) =>
    ({
      kind: 'swap',
      trade: {
        firstToken: { packageHash: 'aa', amountRaw: payAmountRaw },
        secondToken: { packageHash: 'bb', amountRaw: '7' },
        path: ['aa', 'bb'],
        quoteType: 1
      }
    }) as ISwapReviewData;
  const firstReview = tradeReview('100');
  const requotedReview = tradeReview('100');
  const otherReview = tradeReview('200');

  const approvalSent = { type: 'approval:sent', hash: 'cd' };
  const pendingApproval = { hash: 'cd', isDeploy: true };

  // Setting state during render re-runs the hook with its refs kept, so the returned apis are
  // one page's submit hook seen before and after the user picked another review.
  const renderHookForReviews = (
    ...reviews: ISwapReviewData[]
  ): ISwapSubmitApi[] => {
    const apis: ISwapSubmitApi[] = [];

    const Probe = () => {
      const [index, setIndex] = useState(0);
      apis[index] = useSwapSubmit({
        review: reviews[index],
        onSubmitted: () => undefined,
        onLedgerStep: () => undefined
      });

      if (index < reviews.length - 1) {
        setIndex(index + 1);
      }

      return null;
    };

    renderToStaticMarkup(<Probe />);

    return apis;
  };

  const press = async (api: ISwapSubmitApi) => {
    await api.parkLedgerPayload();
    await api.submit();
  };

  const lastParked = () => {
    const [action] = jest.mocked(dispatchToMainStore).mock.lastCall!;

    return JSON.parse((action as unknown as { payload: string }).payload);
  };

  beforeEach(() => {
    forgetSentApproval();
    mockStartSwap.mockReset();
    mockNavigate.mockClear();
    jest.mocked(dispatchToMainStore).mockClear();
    mockStartSwap.mockReturnValue({
      events$: of(approvalSent),
      done: Promise.resolve()
    });
  });

  it('keeps the recorded approval when the same trade is re-parked mid-run', async () => {
    const events$ = new Subject();
    let finish: () => void = () => undefined;
    const done = new Promise<void>(resolve => {
      finish = resolve;
    });
    mockStartSwap.mockReturnValueOnce({ events$, done });

    const [first, second] = renderHookForReviews(firstReview, requotedReview);
    const firstRun = press(first);
    await first.parkLedgerPayload();
    events$.next(approvalSent);

    await second.parkLedgerPayload();
    expect(lastParked()).toMatchObject({ pendingApproval });

    finish();
    await firstRun;
  });

  it('records a Transaction V1 approval as one for a Ledger account that signs V1', async () => {
    mockAccountSupports.mockReturnValueOnce([
      CasperWalletSupports.signTransactionV1
    ]);
    const [api] = renderHookForReviews(firstReview);

    await press(api);

    expect(lastParked().pendingApproval).toEqual({
      hash: 'cd',
      isDeploy: false
    });
  });

  it('re-parks a carried approval as the kind of hash it was sent as', async () => {
    mockAccountSupports
      .mockReturnValueOnce([])
      .mockReturnValueOnce([CasperWalletSupports.signTransactionV1]);
    const [first, second] = renderHookForReviews(firstReview, requotedReview);

    await press(first);
    await press(second);

    expect(lastParked().pendingApproval).toEqual(pendingApproval);
  });

  it('hands a parked approval to the next run of the same trade', async () => {
    const [first, second] = renderHookForReviews(firstReview, requotedReview);

    await press(first);
    await press(second);

    expect(mockStartSwap).toHaveBeenCalledTimes(2);
    expect(mockStartSwap.mock.calls[1][0]).toMatchObject({ pendingApproval });
  });

  it('clears the recorded approval when the trade changes', async () => {
    const [first, second] = renderHookForReviews(firstReview, otherReview);

    await press(first);
    expect(lastParked()).toMatchObject({ pendingApproval });

    await second.parkLedgerPayload();
    expect(lastParked()).not.toHaveProperty('pendingApproval');

    await second.submit();
    expect(mockStartSwap).toHaveBeenCalledTimes(2);
    expect(mockStartSwap.mock.calls[1][0]).not.toHaveProperty(
      'pendingApproval'
    );
  });

  it('clears the recorded approval when the slippage changes', async () => {
    mockSelectSlippage.mockReturnValueOnce(1).mockReturnValueOnce(3);
    const [first, second] = renderHookForReviews(firstReview, requotedReview);

    await press(first);
    expect(lastParked()).toMatchObject({ slippage: 1, pendingApproval });

    await second.parkLedgerPayload();
    expect(lastParked()).toMatchObject({ slippage: 3 });
    expect(lastParked()).not.toHaveProperty('pendingApproval');

    await second.submit();
    expect(mockStartSwap).toHaveBeenCalledTimes(2);
    expect(mockStartSwap.mock.calls[1][0]).not.toHaveProperty(
      'pendingApproval'
    );
  });

  it('does not record an approval against a trade parked while it was being signed', async () => {
    const events$ = new Subject();
    let finish: () => void = () => undefined;
    const done = new Promise<void>(resolve => {
      finish = resolve;
    });
    mockStartSwap.mockReturnValueOnce({ events$, done });

    const [first, second] = renderHookForReviews(firstReview, otherReview);
    const firstRun = press(first);
    await first.parkLedgerPayload();
    await second.parkLedgerPayload();

    events$.next(approvalSent);
    finish();
    await firstRun;

    await second.submit();
    expect(mockStartSwap).toHaveBeenCalledTimes(2);
    expect(mockStartSwap.mock.calls[1][0]).not.toHaveProperty(
      'pendingApproval'
    );
  });

  it('clears the recorded approval on a Ledger failure', async () => {
    mockStartSwap.mockReturnValueOnce({
      events$: of(approvalSent, {
        type: 'failed',
        leg: 'swap',
        error: new LedgerError({ status: LedgerEventStatus.DeviceLocked })
      }),
      done: Promise.resolve()
    });

    const [api] = renderHookForReviews(firstReview);
    await press(api);

    // The Ledger view stays up to render the failure.
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(lastParked()).toMatchObject({ kind: 'swap', slippage: 1 });
    expect(lastParked()).not.toHaveProperty('pendingApproval');

    await press(api);
    expect(mockStartSwap).toHaveBeenCalledTimes(2);
    expect(mockStartSwap.mock.calls[1][0]).not.toHaveProperty(
      'pendingApproval'
    );
  });

  it('navigates to the error page on a non-Ledger failure', async () => {
    mockStartSwap.mockReturnValueOnce({
      events$: of(approvalSent, {
        type: 'failed',
        leg: 'swap',
        error: new Error('node is down')
      }),
      done: Promise.resolve()
    });

    const [api] = renderHookForReviews(firstReview);
    await press(api);

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/error', expect.anything());
  });
});

describe('useSwapSubmit after cancelRun', () => {
  it('shows neither the progress nor the success of the run for another review', async () => {
    const events$ = new Subject();
    const cancel = jest.fn();
    let finish: () => void = () => undefined;
    const done = new Promise<void>(resolve => {
      finish = resolve;
    });
    mockStartSwap.mockReset();
    mockStartSwap.mockReturnValue({ events$, done, cancel });
    const onSubmitted = jest.fn();
    const otherReview = { kind: 'swap', trade: {} } as ISwapReviewData;
    const processing: boolean[] = [];
    let flowState: ISwapSubmitApi['flowState'] | undefined;

    // Setting state during render re-runs the hook with its refs and state kept.
    const Probe = () => {
      const [pass, setPass] = useState(0);
      const api = useSwapSubmit({
        review: pass < 2 ? swapReview : otherReview,
        onSubmitted,
        onLedgerStep: () => undefined
      });
      processing[pass] = api.isProcessing;
      flowState = api.flowState;

      if (pass === 0) {
        void api.submit();
        events$.next({ type: 'approval:checking' });
      } else if (pass === 1) {
        api.cancelRun();
      } else if (pass === 2) {
        events$.next({ type: 'swap:signing' });
        events$.next({ type: 'swap:sent', hash: 'cd' });
      }

      if (pass < 3) {
        setPass(pass + 1);
      }

      return null;
    };

    renderToStaticMarkup(<Probe />);

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(processing).toEqual([false, true, false, false]);
    expect(flowState).toEqual({ kind: 'swap', state: initialSwapFlowState });
    expect(onSubmitted).not.toHaveBeenCalled();

    finish();
    await done;
  });

  it('keeps the next review submittable when the cancelled swap goes out late', async () => {
    const review = (payAmountRaw: string) =>
      ({
        kind: 'swap',
        trade: {
          firstToken: { packageHash: 'aa', amountRaw: payAmountRaw },
          secondToken: { packageHash: 'bb', amountRaw: '7' },
          quoteType: 1
        }
      }) as ISwapReviewData;
    const flow = () => {
      const events$ = new Subject();
      let finish: () => void = () => undefined;
      const done = new Promise<void>(resolve => {
        finish = resolve;
      });

      return { events$, done, finish, cancel: jest.fn() };
    };
    const first = flow();
    const second = flow();
    mockStartSwap.mockReset();
    mockStartSwap
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second)
      .mockReturnValue({ events$: of(), done: Promise.resolve() });
    const apis: ISwapSubmitApi[] = [];

    // Setting state during render re-runs the hook with its refs kept.
    const Probe = () => {
      const [pass, setPass] = useState(0);
      apis[pass] = useSwapSubmit({
        review: review(pass === 0 ? '300' : '400'),
        onSubmitted: () => undefined,
        onLedgerStep: () => undefined
      });

      if (pass === 0) {
        setPass(1);
      }

      return null;
    };

    renderToStaticMarkup(<Probe />);

    const firstRun = apis[0].submit();
    apis[0].cancelRun();
    const secondRun = apis[1].submit();

    first.events$.next({ type: 'swap:sent', hash: 'cd' });
    first.finish();
    await firstRun;
    await new Promise(resolve => setImmediate(resolve));
    expect(mockStartSwap).toHaveBeenCalledTimes(2);

    second.events$.next({ type: 'cancelled', leg: 'swap' });
    second.finish();
    await secondRun;
    await apis[1].submit();

    expect(mockStartSwap).toHaveBeenCalledTimes(3);
  });
});

describe('useSwapSubmit while a previous run is finishing', () => {
  it('reports that it is processing and waiting', () => {
    const { run } = openSwapRun(
      {
        publicKey: 'public-key',
        network: 'testnet',
        trade: { kind: 'wrap', direction: 'wrap', rawAmount: '9' }
      },
      wrapReview
    );
    const reported: [boolean, boolean][] = [];

    renderHook(
      wrapReview,
      ({ submit, isProcessing, isWaitingForPreviousRun }) => {
        reported.push([isProcessing, isWaitingForPreviousRun]);

        if (reported.length === 1) {
          void submit();
        }
      }
    );

    expect(reported).toEqual([
      [false, false],
      [true, true]
    ]);

    run.cancel();
    run.settle();
  });
});

describe('useSwapSubmit cancelRun', () => {
  it('stays the same function when the callbacks change between renders', () => {
    const cancels: ISwapSubmitApi['cancelRun'][] = [];

    const Probe = () => {
      const [pass, setPass] = useState(0);
      const { cancelRun } = useSwapSubmit({
        review: swapReview,
        onSubmitted: () => undefined,
        onLedgerStep: () => undefined
      });
      cancels[pass] = cancelRun;

      if (pass === 0) {
        setPass(1);
      }

      return null;
    };

    renderToStaticMarkup(<Probe />);

    expect(cancels[1]).toBe(cancels[0]);
  });
});
