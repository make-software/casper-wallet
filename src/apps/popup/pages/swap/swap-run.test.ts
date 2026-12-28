import {
  ISwapRunTarget,
  createCancellableSigner,
  forgetSentApproval,
  isSameSwapRunTarget,
  openSwapRun,
  recallSentApproval,
  rememberSentApproval
} from './swap-run';
import { ISwapReviewData } from './types';

const review = {} as ISwapReviewData;
const wrap: ISwapRunTarget = {
  publicKey: 'pk',
  network: 'testnet',
  trade: { kind: 'wrap', direction: 'wrap', rawAmount: '1' }
};
const swap = {
  ...wrap,
  trade: {
    kind: 'swap',
    slippage: 1,
    trade: {
      firstToken: { packageHash: 'aa', amountRaw: '1' },
      secondToken: { packageHash: 'bb', amountRaw: '7' }
    }
  }
} as ISwapRunTarget;

describe('isSameSwapRunTarget', () => {
  it('holds for an equal wrap and an equal swap', () => {
    expect(isSameSwapRunTarget(wrap, { ...wrap })).toBe(true);
    expect(isSameSwapRunTarget(swap, { ...swap })).toBe(true);
  });

  it.each<[string, ISwapRunTarget]>([
    ['account', { ...wrap, publicKey: 'other' }],
    ['network', { ...wrap, network: 'mainnet' }],
    ['kind', swap],
    [
      'direction',
      {
        ...wrap,
        trade: { kind: 'wrap', direction: 'unwrap', rawAmount: '1' }
      }
    ],
    [
      'amount',
      { ...wrap, trade: { kind: 'wrap', direction: 'wrap', rawAmount: '2' } }
    ]
  ])('does not hold when the %s differs', (_, other) => {
    expect(isSameSwapRunTarget(wrap, other)).toBe(false);
  });
});

describe('sent approval', () => {
  const approval = { hash: 'cd', isDeploy: false };

  it('is recalled for the same account, network and swap only', () => {
    rememberSentApproval(swap, approval);

    expect(recallSentApproval({ ...swap })).toEqual(approval);
    expect(recallSentApproval({ ...swap, publicKey: 'other' })).toBeUndefined();
    expect(recallSentApproval({ ...swap, network: 'mainnet' })).toBeUndefined();

    forgetSentApproval();
    expect(recallSentApproval(swap)).toBeUndefined();
  });
});

describe('openSwapRun', () => {
  it('hands over the previous run until it has settled', async () => {
    const first = openSwapRun(wrap, review);
    const second = openSwapRun(wrap, review);

    expect(first.previous).toBeNull();
    expect(second.previous).toBe(first.run);

    // The older run settling must not hide the newer one.
    first.run.settle();
    await first.run.settled;
    const third = openSwapRun(wrap, review);
    expect(third.previous).toBe(second.run);

    third.run.settle();
    expect(openSwapRun(wrap, review).previous).toBeNull();
  });

  it('stops a flow attached before or after the cancel', () => {
    const { run } = openSwapRun(wrap, review);
    const stopEarly = jest.fn();
    const stopLate = jest.fn();

    run.onCancel(stopEarly);
    expect(stopEarly).not.toHaveBeenCalled();

    run.cancel();
    run.onCancel(stopLate);

    expect(run.isCancelled()).toBe(true);
    expect(stopEarly).toHaveBeenCalledTimes(1);
    expect(stopLate).toHaveBeenCalledTimes(1);
  });
});

describe('createCancellableSigner', () => {
  it.each(['signTransaction', 'getSignedTransaction', 'signMessage'] as const)(
    'refuses %s once cancelled and passes it through before that',
    async method => {
      let isCancelled = false;
      const sign = jest.fn(async () => 'signed');
      const signer = createCancellableSigner(
        { publicKeyHex: 'pk', [method]: sign } as never,
        () => isCancelled
      );
      const call = () => (signer[method] as (arg: string) => unknown)('input');

      await expect(call()).resolves.toBe('signed');

      isCancelled = true;
      await expect(call()).rejects.toThrow();
      expect(sign).toHaveBeenCalledTimes(1);
    }
  );
});
