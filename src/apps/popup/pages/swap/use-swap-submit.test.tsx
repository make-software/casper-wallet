import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Subject, of } from 'rxjs';

import { ISwapReviewData } from './types';
import { ISwapSubmitApi, useSwapSubmit } from './use-swap-submit';

const mockStartSwap = jest.fn();
const mockStartWrap = jest.fn();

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
  selectSwapSlippageSetting: () => 1
}));
// A Ledger account builds its signer synchronously, so `submit` reaches the runner in one tick.
jest.mock('@background/redux/vault/selectors', () => ({
  selectIsActiveAccountFromLedger: () => true,
  selectVaultActiveAccount: () => ({ publicKey: 'public-key' })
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
  useTypedNavigate: () => jest.fn()
}));
jest.mock('@libs/layout', () => ({}));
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
