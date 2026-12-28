import {
  LedgerError,
  LedgerEventStatus,
  SwapQuoteType,
  TransactionTimeoutError
} from 'casper-wallet-core';
import React, { EffectCallback } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { accountPendingDeployHashesChanged } from '@background/redux/account-info/actions';
import { dispatchToMainStore } from '@background/redux/utils';

import { forgetSentApproval } from './swap-run';
import { ISwapReviewData } from './types';
import { ISwapSubmitApi, useSwapSubmit } from './use-swap-submit';

const mockEffects: EffectCallback[] = [];
let mockIsLedgerAccount: boolean;
// One account per test, so what the module remembers for one cannot reach another.
let mockPublicKey = 'pk';
let mockSupports: string[] = [];
let testCount = 0;
const mockSend = jest.fn();
const mockSign = jest.fn();
const mockCheckApprovalRequired = jest.fn();
const mockWaitForTransaction = jest.fn();
const mockLookUpSentRun = jest.fn();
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
  selectVaultActiveAccount: () => ({
    name: 'Account 1',
    publicKey: mockPublicKey,
    supports: mockSupports
  })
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
    // Only the one-off lookup of an unseen run bounds its own wait.
    waitForTransaction: (params: { timeoutMs?: number }) =>
      params.timeoutMs == null
        ? mockWaitForTransaction(params)
        : mockLookUpSentRun(params)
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

const swapReview = (
  payAmountRaw = '100',
  {
    payId = 'aa',
    receiveId = 'bb',
    receiveAmountRaw = '7',
    quoteType = SwapQuoteType.ExactIn
  } = {}
) =>
  ({
    kind: 'swap',
    trade: {
      firstToken: {
        id: payId,
        packageHash: payId,
        amountRaw: payAmountRaw,
        decimals: 9
      },
      // Native CSPR carries the wrapped token's package hash; only `id` differs.
      secondToken: {
        id: receiveId,
        packageHash: 'bb',
        amountRaw: receiveAmountRaw
      },
      path: ['aa', 'bb'],
      quoteType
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
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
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
    mockPublicKey = `pk-${++testCount}`;
    mockSupports = [];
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
    mockLookUpSentRun.mockReset().mockRejectedValue(new Error('pending'));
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

    await mountPage(swapReview()).submit();
    expect(sent()).toEqual(['swap', 'swap']);
  });

  it('submits again on the same page after a cancel', async () => {
    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    page.cancelRun();

    await page.submit();

    expect(sent()).toEqual(['approval', 'swap']);
    expect(page.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('carries over an approval that was still being sent', async () => {
    mockWaitForTransaction.mockReset().mockResolvedValue({ status: 'success' });
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);
    await leaveWhileApproving();
    const secondRun = mountPage(swapReview()).submit();

    broadcast.resolve('approval-hash');
    await secondRun;

    expect(sent()).toEqual(['approval', 'swap']);
    expect(recordedHashes()).toEqual(['approval-hash', 'swap-hash']);
  });

  /** Confirms a swap, leaves while it is broadcasting and returns the broadcast. */
  const leaveWhileBroadcasting = async (review = swapReview()) => {
    mockCheckApprovalRequired.mockResolvedValue(false);
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);

    const page = mountPage(review);
    void page.submit();
    await settleAll();
    page.leave();

    return broadcast;
  };

  /** Confirms a swap and leaves while its approval is still landing. */
  const leaveWhileApproving = async (review = swapReview()) => {
    const page = mountPage(review);
    void page.submit();
    await settleAll();
    page.leave();
    await settleAll();
  };

  const expectUnconfirmedError = () =>
    expect(mockNavigate).toHaveBeenCalledWith(
      '/error',
      expect.objectContaining({
        errorContentText: expect.stringContaining('block explorer')
      })
    );

  it('shows the unseen success once instead of sending again', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.resolve('late-hash');
    await settleAll();

    const second = mountPage(swapReview());
    await second.submit();

    expect(sent()).toEqual(['swap']);
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);

    await second.submit();
    expect(sent()).toEqual(['swap']);

    await mountPage(swapReview()).submit();
    expect(sent()).toEqual(['swap', 'swap']);
  });

  it('sends nothing when a waiting confirm cannot know whether the swap went out', async () => {
    const broadcast = await leaveWhileBroadcasting();
    const second = mountPage(swapReview());
    const secondRun = second.submit();

    broadcast.reject(new Error('socket hang up'));
    await secondRun;

    expect(sent()).toEqual(['swap']);
    expect(second.onSubmitted).not.toHaveBeenCalled();
    expectUnconfirmedError();
  });

  it('sends nothing on a later confirm after a lost broadcast response', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.reject(new Error('socket hang up'));
    await settleAll();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['swap']);
    expectUnconfirmedError();
  });

  it('pays for no second approval when the first response is lost', async () => {
    const broadcast = deferred<string>();
    mockSend.mockReturnValueOnce(broadcast.promise);
    await leaveWhileApproving();
    broadcast.reject(new Error('socket hang up'));
    await settleAll();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval']);
    expectUnconfirmedError();
  });

  it('sends again after the node rejected the abandoned swap', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.reject(
      Object.assign(new Error('invalid transaction'), { code: -32016 })
    );
    await settleAll();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['swap', 'swap']);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('keeps the unseen swap across a confirm of another one', async () => {
    const broadcast = await leaveWhileBroadcasting();
    const other = mountPage(swapReview('200'));
    void other.submit();
    other.leave();
    const third = mountPage(swapReview());
    const thirdRun = third.submit();

    broadcast.resolve('late-hash');
    await thirdRun;

    expect(sent()).toEqual(['swap']);
    expect(third.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('keeps a landing approval across a wrap', async () => {
    await leaveWhileApproving();
    await mountPage(wrapReview).submit();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'wrap', 'swap']);
  });

  it('keeps a landing approval when a signature is declined on the device', async () => {
    await leaveWhileApproving(swapReview('200'));
    mockCheckApprovalRequired.mockResolvedValueOnce(false);
    mockSign.mockRejectedValueOnce(
      new LedgerError({ status: LedgerEventStatus.SignatureCanceled })
    );
    await mountPage(swapReview('100')).submit();

    await mountPage(swapReview('200')).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('keeps a landing approval when the allowance check fails once', async () => {
    await leaveWhileApproving();
    mockCheckApprovalRequired.mockRejectedValueOnce(new Error('rpc down'));
    await mountPage(swapReview()).submit();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('keeps a landing approval when another token is approved', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving();
    await leaveWhileApproving(swapReview('100', { payId: 'cc' }));

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'approval', 'swap']);
  });

  it('pays for a new approval once the first one failed on chain', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValueOnce({ status: 'failure' })
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving();
    await mountPage(swapReview()).submit();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'approval', 'swap']);
  });

  const exactOut = (payAmountRaw: string) =>
    swapReview(payAmountRaw, { quoteType: SwapQuoteType.ExactOut });

  it('reuses the approval when the same receive amount is requoted', async () => {
    await leaveWhileApproving(exactOut('100'));

    await mountPage(exactOut('101')).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('approves again when the requoted pay amount outgrows the approval', async () => {
    await leaveWhileApproving(exactOut('100'));

    await mountPage(exactOut('200')).submit();

    expect(sent()).toEqual(['approval', 'approval', 'swap']);
  });

  it('does not send a requoted receive amount twice', async () => {
    const broadcast = await leaveWhileBroadcasting(exactOut('100'));
    const secondRun = mountPage(exactOut('101')).submit();

    broadcast.resolve('late-hash');
    await secondRun;

    expect(sent()).toEqual(['swap']);
  });

  it('sends a swap that receives CSPR instead of WCSPR', async () => {
    const broadcast = await leaveWhileBroadcasting(
      swapReview('100', { receiveId: 'cspr' })
    );
    const second = mountPage(swapReview());
    const secondRun = second.submit();

    broadcast.resolve('late-hash');
    await secondRun;

    expect(sent()).toEqual(['swap', 'swap']);
  });

  it('keeps the kind of hash a carried approval was sent as', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving();
    mockSupports = ['sign-transactionv1'];
    await leaveWhileApproving();
    await mountPage(swapReview()).submit();

    const carried = mockWaitForTransaction.mock.calls
      .slice(1, 3)
      .map(([{ isDeploy }]) => isDeploy);
    expect(carried).toEqual([isLedgerAccount, isLedgerAccount]);
  });

  it.each([
    ['a failed node request', { code: -32018 }],
    ['an internal node error', { code: -32603 }],
    ['a transport error code', { code: 502 }],
    ['an HTTP status alone', { statusCode: 502 }]
  ])('sends nothing on a later confirm after %s', async (_, detail) => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.reject(Object.assign(new Error('request failed'), detail));
    await settleAll();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['swap']);
    expectUnconfirmedError();
  });

  it('sends again after the node called the abandoned swap an invalid deploy', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.reject(
      Object.assign(new Error('invalid deploy'), { code: -32008 })
    );
    await settleAll();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['swap', 'swap']);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('pays for a new approval once the first one can no longer land', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockRejectedValueOnce(new TransactionTimeoutError('approval-hash'))
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving();
    await mountPage(swapReview()).submit();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'approval', 'swap']);
  });

  it('keeps a landing approval when its status cannot be looked up', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockRejectedValueOnce(new Error('rpc down'))
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving();
    await mountPage(swapReview()).submit();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('keeps a landing approval when a smaller swap fails before it is sent', async () => {
    await leaveWhileApproving(swapReview('200'));
    mockCheckApprovalRequired.mockResolvedValueOnce(false);
    mockSign.mockRejectedValueOnce(new Error('signing failed'));
    await mountPage(swapReview('100')).submit();

    await mountPage(swapReview('200')).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('waits for a larger approval of the same token instead of paying for a third', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving(swapReview('100'));
    await leaveWhileApproving(swapReview('200'));

    await mountPage(swapReview('100')).submit();

    expect(sent()).toEqual(['approval', 'approval', 'swap']);
  });

  it('pays for its own approval when a smaller one of the same token was sent since', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving(swapReview('200'));
    await leaveWhileApproving(swapReview('100'));

    await mountPage(swapReview('200')).submit();

    expect(sent()).toEqual(['approval', 'approval', 'approval', 'swap']);
  });

  it('approves again when a requote outgrows the smaller approval the swap was moved to', async () => {
    mockWaitForTransaction
      .mockReset()
      .mockImplementationOnce(waitUntilAborted)
      .mockImplementationOnce(waitUntilAborted)
      .mockResolvedValue({ status: 'success' });
    await leaveWhileApproving(exactOut('100'));
    await leaveWhileApproving(swapReview('90'));

    await mountPage(exactOut('115')).submit();

    expect(sent()).toEqual(['approval', 'approval', 'approval', 'swap']);
  });

  it.each([
    ['staying on the page', false],
    ['after leaving', true]
  ])(
    'keeps a landing approval when the node refuses a smaller swap %s',
    async (_, isLeaving) => {
      await leaveWhileApproving(swapReview('200'));
      mockCheckApprovalRequired.mockResolvedValueOnce(false);
      const broadcast = deferred<string>();
      mockSend.mockReturnValueOnce(broadcast.promise);
      const page = mountPage(swapReview('100'));
      const run = page.submit();
      await settleAll();

      if (isLeaving) {
        page.leave();
      }

      broadcast.reject(
        Object.assign(new Error('invalid transaction'), { code: -32016 })
      );
      await run;
      await settleAll();

      await mountPage(swapReview('200')).submit();

      expect(sent()).toEqual(['approval', 'swap', 'swap']);
    }
  );

  it('keeps a landed approval when the swap is declined on the device', async () => {
    mockWaitForTransaction.mockReset().mockResolvedValue({ status: 'success' });
    mockSign
      .mockImplementationOnce(async tx => tx)
      .mockRejectedValueOnce(
        new LedgerError({ status: LedgerEventStatus.SignatureCanceled })
      );
    await mountPage(swapReview()).submit();
    expect(sent()).toEqual(['approval']);

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('keeps a landed approval when the page is left before the swap is signed', async () => {
    mockWaitForTransaction.mockReset().mockResolvedValue({ status: 'success' });
    const signature = deferred<unknown>();
    mockSign
      .mockImplementationOnce(async tx => tx)
      .mockReturnValueOnce(signature.promise);
    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    expect(sent()).toEqual(['approval']);
    expect(mockSign).toHaveBeenCalledTimes(2);

    page.leave();
    signature.resolve('signed');
    await settleAll();

    await mountPage(swapReview()).submit();

    expect(sent()).toEqual(['approval', 'swap']);
  });

  it('approves again after a swap that may have spent the allowance', async () => {
    mockWaitForTransaction.mockReset().mockResolvedValue({ status: 'success' });
    const broadcast = deferred<string>();
    mockSend
      .mockResolvedValueOnce('approval-hash')
      .mockReturnValueOnce(broadcast.promise);
    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    page.leave();
    broadcast.reject(new Error('socket hang up'));
    await settleAll();

    await mountPage(swapReview()).submit();
    expectUnconfirmedError();

    await mountPage(swapReview()).submit();
    expect(sent()).toEqual(['approval', 'swap', 'approval', 'swap']);
  });

  it('approves again after another swap may have spent the same allowance', async () => {
    await leaveWhileApproving(swapReview('200'));
    const broadcast = await leaveWhileBroadcasting(swapReview('100'));
    broadcast.reject(new Error('socket hang up'));
    await settleAll();
    mockCheckApprovalRequired.mockResolvedValue(true);

    await mountPage(swapReview('200')).submit();

    expect(sent()).toEqual(['approval', 'swap', 'approval', 'swap']);
  });

  it('sends the swap again when the unseen one failed on chain', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.resolve('late-hash');
    await settleAll();
    mockLookUpSentRun.mockResolvedValueOnce({ status: 'failure' });

    const second = mountPage(swapReview());
    await second.submit();

    expect(mockLookUpSentRun).toHaveBeenCalledWith(
      expect.objectContaining({ hash: 'late-hash', isDeploy: isLedgerAccount })
    );
    expect(sent()).toEqual(['swap', 'swap']);
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('shows the unseen success when it executed', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.resolve('late-hash');
    await settleAll();
    mockLookUpSentRun.mockResolvedValueOnce({ status: 'success' });

    const second = mountPage(swapReview());
    await second.submit();

    expect(sent()).toEqual(['swap']);
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('keeps the unseen success when the page is left during its lookup', async () => {
    const broadcast = await leaveWhileBroadcasting();
    broadcast.resolve('late-hash');
    await settleAll();
    mockLookUpSentRun.mockImplementationOnce(waitUntilAborted);
    const second = mountPage(swapReview());
    void second.submit();
    await settleAll();
    second.leave();
    await settleAll();

    const third = mountPage(swapReview());
    await third.submit();

    expect(sent()).toEqual(['swap']);
    expect(second.onSubmitted).not.toHaveBeenCalled();
    expect(third.onSubmitted).toHaveBeenCalledTimes(1);
  });
});

describe('a confirm behind an unanswered Ledger prompt', () => {
  beforeEach(() => {
    mockPublicKey = `pk-${++testCount}`;
    forgetSentApproval();
    jest.clearAllMocks();
    mockSign.mockReset().mockImplementation(async tx => tx);
    mockSend.mockReset().mockImplementation(async kind => `${kind}-hash`);
    mockCheckApprovalRequired.mockReset().mockResolvedValue(false);
    mockFetchSecretKey.mockReset().mockResolvedValue('secret');
  });

  /** Confirms a swap on the device and leaves before anyone answers the prompt. */
  const leaveLedgerPrompt = async () => {
    const signature = deferred<unknown>();
    mockSign.mockReturnValueOnce(signature.promise);
    mockIsLedgerAccount = true;

    const page = mountPage(swapReview());
    void page.submit();
    await settleAll();
    page.leave();

    return signature;
  };

  it('sends a software-key swap without waiting for the device', async () => {
    const signature = await leaveLedgerPrompt();

    mockIsLedgerAccount = false;
    const second = mountPage(swapReview());
    void second.submit();
    await settleAll();

    expect(sent()).toEqual(['swap']);
    expect(second.onSubmitted).toHaveBeenCalledTimes(1);

    signature.resolve('signed');
    await settleAll();
    expect(sent()).toEqual(['swap']);
  });

  it.each([
    ['at once', false],
    ['after a software-key swap went around it', true]
  ])('keeps a Ledger swap waiting %s', async (_, isSoftwareSwapBetween) => {
    const signature = await leaveLedgerPrompt();

    if (isSoftwareSwapBetween) {
      mockIsLedgerAccount = false;
      await mountPage(swapReview('200')).submit();
      mockSend.mockClear();
      mockIsLedgerAccount = true;
    }

    const second = mountPage(swapReview());
    const secondRun = second.submit();
    await settleAll();
    expect(sent()).toEqual([]);

    signature.resolve('signed');
    await secondRun;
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
