import React, { EffectCallback } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { accountPendingDeployHashesChanged } from '@background/redux/account-info/actions';
import { dispatchToMainStore } from '@background/redux/utils';

import { forgetSentApproval } from './swap-run';
import { ISwapReviewData } from './types';
import { ISwapSubmitApi, useSwapSubmit } from './use-swap-submit';

const mockEffects: EffectCallback[] = [];
let mockIsLedgerAccount: boolean;
const mockSend = jest.fn();
const mockSign = jest.fn();
const mockCheckApprovalRequired = jest.fn();
const mockWaitForTransaction = jest.fn();
const mockFetchSecretKey = jest.fn();
const mockNavigate = jest.fn();

// The server renderer runs no effects; collecting them lets a test unmount the page.
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useEffect: (effect: EffectCallback) => {
    mockEffects.push(effect);
  }
}));
// The flow runners stay core's own, so the tests see what a cancel really stops.
jest.mock('casper-wallet-core', () => ({
  ...jest.requireActual('casper-wallet-core'),
  createLedgerSigner: () => ({ getSignedTransaction: mockSign }),
  createPrivateKeySigner: () => ({ getSignedTransaction: mockSign })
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
jest.mock('@background/redux/vault/selectors', () => ({
  selectIsActiveAccountFromLedger: () => mockIsLedgerAccount,
  selectVaultActiveAccount: () => ({ name: 'Account 1', publicKey: 'pk' })
}));
jest.mock('@background/redux/utils', () => ({
  dispatchToMainStore: jest.fn()
}));
jest.mock('@background/handlers/vault-secrets', () => ({
  fetchAccountSecretKey: () => mockFetchSecretKey()
}));
jest.mock('@background/signing-repositories', () => ({
  dexContractRepository: {
    checkApprovalRequired: () => mockCheckApprovalRequired(),
    buildApprovalTransaction: async () => ({ transaction: 'approval' }),
    buildSwapTransaction: async () => ({ transaction: 'swap' }),
    buildWrapTransaction: async () => ({ transaction: 'wrap' })
  },
  casperTransactionsRepository: {
    sendDexTransaction: async ({ built, signer }: any) => {
      await signer.getSignedTransaction(built.transaction);

      return mockSend(built.transaction);
    }
  },
  transactionStatusRepository: {
    waitForTransaction: (params: unknown) => mockWaitForTransaction(params)
  }
}));
jest.mock('@popup/hooks/use-account-actions-with-events', () => ({
  useAccountManager: () => ({})
}));
jest.mock('@popup/router', () => ({
  RouterPath: {},
  useTypedNavigate: () => mockNavigate
}));
jest.mock('@libs/crypto/create-asymmetric-key', () => ({
  createAsymmetricKeys: () => ({
    secretKey: { toBytes: () => new Uint8Array() }
  })
}));
jest.mock('@libs/layout', () => ({
  ErrorPath: '/error',
  createErrorLocationState: (state: unknown) => state
}));
jest.mock('@libs/services/ledger', () => ({ ledger: {} }));

const swapReview = (payAmountRaw = '100') =>
  ({
    kind: 'swap',
    trade: {
      firstToken: {
        id: 'aa',
        packageHash: 'aa',
        amountRaw: payAmountRaw,
        decimals: 9
      },
      secondToken: { id: 'bb', packageHash: 'bb', amountRaw: '7' },
      path: ['aa', 'bb'],
      quoteType: 1
    }
  }) as ISwapReviewData;
const wrapReview = {
  kind: 'wrap',
  direction: 'wrap',
  rawAmount: '1'
} as ISwapReviewData;

interface MountedPage extends ISwapSubmitApi {
  leave: () => void;
  onSubmitted: jest.Mock;
  onLedgerStep: jest.Mock;
}

const mountPage = (review: ISwapReviewData): MountedPage => {
  const onSubmitted = jest.fn();
  const onLedgerStep = jest.fn();
  let api: ISwapSubmitApi | undefined;

  const Probe = () => {
    api = useSwapSubmit({ review, onSubmitted, onLedgerStep });

    return null;
  };

  mockEffects.length = 0;
  renderToStaticMarkup(<Probe />);
  const cleanups = mockEffects.map(effect => effect());

  return {
    ...api!,
    onSubmitted,
    onLedgerStep,
    leave: () => cleanups.forEach(cleanup => cleanup?.())
  };
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });

  return { promise, resolve };
};

const settleAll = () => new Promise(resolve => setImmediate(resolve));

const sent = () => mockSend.mock.calls.map(([kind]) => kind);

const recordedHashes = () =>
  jest
    .mocked(dispatchToMainStore)
    .mock.calls.map(([action]) => action)
    .filter(accountPendingDeployHashesChanged.match)
    .map(({ payload }) => payload);

const waitUntilAborted = ({ signal }: { signal: AbortSignal }) =>
  new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });

describe.each([
  ['a software-key account', false],
  ['a Ledger account', true]
])('leaving a running swap with %s', (_, isLedgerAccount) => {
  beforeEach(() => {
    mockIsLedgerAccount = isLedgerAccount;
    forgetSentApproval();
    jest.clearAllMocks();
    mockSign.mockReset().mockImplementation(async tx => tx);
    mockSend.mockReset().mockImplementation(async kind => `${kind}-hash`);
    mockCheckApprovalRequired.mockReset().mockResolvedValue(true);
    mockFetchSecretKey.mockReset().mockResolvedValue('secret');
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValue({ status: 'success' });
  });

  it('sends one approval and one swap when the same swap is confirmed again', async () => {
    const first = mountPage(swapReview());
    void first.submit();
    await settleAll();
    expect(sent()).toEqual(['approval']);

    first.leave();
    await settleAll();

    const second = mountPage(swapReview());
    await second.submit();

    expect(sent()).toEqual(['approval', 'swap']);
    expect(mockWaitForTransaction).toHaveBeenLastCalledWith(
      expect.objectContaining({ hash: 'approval-hash' })
    );
    expect(recordedHashes()).toEqual(['approval-hash', 'swap-hash']);
    expect(first.onSubmitted).not.toHaveBeenCalled();
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('sends nothing more when the user does not return', async () => {
    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    page.leave();
    await settleAll();

    expect(sent()).toEqual(['approval']);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('starts nothing when a prepared submit lands after leaving', async () => {
    const page = mountPage(swapReview());
    page.leave();
    await page.submit();

    expect(mockCheckApprovalRequired).not.toHaveBeenCalled();
    expect(sent()).toEqual([]);
  });

  it('pays for a new approval when another amount is confirmed', async () => {
    const first = mountPage(swapReview('100'));
    void first.submit();
    await settleAll();
    first.leave();

    await mountPage(swapReview('200')).submit();

    expect(sent()).toEqual(['approval', 'approval', 'swap']);
  });

  it('does not wait for a spent approval once a swap went out', async () => {
    const first = mountPage(swapReview());
    void first.submit();
    await settleAll();
    first.leave();
    await mountPage(swapReview()).submit();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'swap', 'approval', 'swap']);
  });

  it('records a swap that was already on its way and does not send it again', async () => {
    mockCheckApprovalRequired.mockResolvedValue(false);
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);

    const first = mountPage(swapReview());
    void first.submit();
    await settleAll();
    first.leave();

    const second = mountPage(swapReview());
    const secondRun = second.submit();
    await settleAll();
    expect(sent()).toEqual(['swap']);

    broadcast.resolve('late-hash');
    await secondRun;

    expect(sent()).toEqual(['swap']);
    expect(recordedHashes()).toEqual(['late-hash']);
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('remembers a late swap across a second leave', async () => {
    mockCheckApprovalRequired.mockResolvedValue(false);
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);

    const first = mountPage(swapReview());
    void first.submit();
    await settleAll();
    first.leave();
    const second = mountPage(swapReview());
    void second.submit();
    second.leave();
    const third = mountPage(swapReview());
    const thirdRun = third.submit();

    broadcast.resolve('late-hash');
    await thirdRun;

    expect(sent()).toEqual(['swap']);
    expect(second.onSubmitted).not.toHaveBeenCalled();
    expect(third.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('sends another swap only after the late one is out', async () => {
    mockCheckApprovalRequired.mockResolvedValue(false);
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);

    const first = mountPage(swapReview('100'));
    void first.submit();
    await settleAll();
    first.leave();
    const secondRun = mountPage(swapReview('200')).submit();
    await settleAll();
    expect(sent()).toEqual(['swap']);

    broadcast.resolve('late-hash');
    await secondRun;

    expect(sent()).toEqual(['swap', 'swap']);
  });

  it('broadcasts nothing when the signature arrives after leaving', async () => {
    mockCheckApprovalRequired.mockResolvedValue(false);
    const signature = deferred<unknown>();
    mockSign.mockReturnValueOnce(signature.promise);

    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    page.leave();
    signature.resolve('signed');
    await settleAll();

    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual([]);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('does not send a wrap again while the first one is on its way', async () => {
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);

    const first = mountPage(wrapReview);
    void first.submit();
    await settleAll();
    first.leave();
    const second = mountPage({ ...wrapReview });
    const secondRun = second.submit();
    broadcast.resolve('wrap-hash');
    await secondRun;

    expect(sent()).toEqual(['wrap']);
    expect(recordedHashes()).toEqual(['wrap-hash']);
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('shows a late success after a cancel only while its own review is on screen', async () => {
    mockCheckApprovalRequired.mockResolvedValue(false);
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);

    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    page.cancelRun();
    broadcast.resolve('late-hash');
    await settleAll();
    expect(page.onSubmitted).toHaveBeenCalledTimes(1);

    await page.submit();
    expect(sent()).toEqual(['swap']);
  });
});

it('starts no flow when the page is left while the secret key is read', async () => {
  jest.clearAllMocks();
  mockIsLedgerAccount = false;
  const secretKey = deferred<string>();
  mockFetchSecretKey.mockReset().mockReturnValueOnce(secretKey.promise);
  mockCheckApprovalRequired.mockReset();

  const page = mountPage(swapReview());
  const run = page.submit();
  page.leave();
  secretKey.resolve('secret');
  await run;

  expect(mockCheckApprovalRequired).not.toHaveBeenCalled();
});
