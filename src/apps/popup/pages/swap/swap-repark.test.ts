import { ISwapQuotedTrade, SwapQuoteType } from 'casper-wallet-core';

import { ILedgerSwapPayload } from '@popup/pages/swap/ledger-trade';
import {
  isParkedFor,
  isSameSwapTerms,
  resolveApprovalToCarry,
  resolveParkedSwapPayload,
  withoutPendingApproval
} from '@popup/pages/swap/swap-repark';

const trade: ISwapQuotedTrade = {
  firstToken: {
    id: 'cspr',
    name: 'Casper',
    symbol: 'CSPR',
    icon: null,
    decimals: 9,
    packageHash: '0'.repeat(64),
    isWhitelisted: true,
    isBlacklisted: false,
    fiatRates: null,
    totalValueLocked: null,
    volume24h: null,
    amountFormatted: '500',
    amountRaw: '500000000000'
  },
  secondToken: {
    id: 'bb',
    name: 'Fatso',
    symbol: 'FATSO',
    icon: null,
    decimals: 18,
    packageHash: 'f'.repeat(64),
    isWhitelisted: true,
    isBlacklisted: false,
    fiatRates: null,
    totalValueLocked: null,
    volume24h: null,
    amountFormatted: '1921.899324523',
    amountRaw: '1921899324523000000000'
  },
  path: ['0'.repeat(64), 'f'.repeat(64)],
  quoteType: SwapQuoteType.ExactIn
};

const parkedSwap: ILedgerSwapPayload = {
  kind: 'swap',
  trade,
  slippage: 1.5,
  deadline: 20
};

const parkedWrap: ILedgerSwapPayload = {
  kind: 'wrap',
  direction: 'wrap',
  rawAmount: '500000000000'
};

describe('resolveParkedSwapPayload', () => {
  it('re-parks on the approval leg, carrying the hash forward', () => {
    expect(
      resolveParkedSwapPayload(
        { kind: 'sent', hash: 'aa'.repeat(32), isSubmitted: false },
        parkedSwap,
        false
      )
    ).toEqual({
      ...parkedSwap,
      pendingApproval: { hash: 'aa'.repeat(32), isDeploy: false }
    });
  });

  it('does not re-park the swap leg — the park is cleared as it is today', () => {
    expect(
      resolveParkedSwapPayload(
        { kind: 'sent', hash: 'bb'.repeat(32), isSubmitted: true },
        parkedSwap,
        false
      )
    ).toBeNull();
  });

  it("does not re-park a wrap's single leg — the park is cleared as it is today", () => {
    expect(
      resolveParkedSwapPayload(
        { kind: 'sent', hash: 'cc'.repeat(32), isSubmitted: true },
        parkedWrap,
        false
      )
    ).toBeNull();
  });

  it('preserves the trade terms the user confirmed when re-parking', () => {
    const result = resolveParkedSwapPayload(
      { kind: 'sent', hash: 'dd'.repeat(32), isSubmitted: false },
      parkedSwap,
      true
    );

    expect(result?.kind).toBe('swap');
    expect(result).toMatchObject({
      trade: parkedSwap.trade,
      slippage: parkedSwap.slippage,
      deadline: parkedSwap.deadline
    });
  });

  it('clears the park, including any recorded approval, on cancellation', () => {
    const withApproval: ILedgerSwapPayload = {
      ...parkedSwap,
      pendingApproval: { hash: 'ee'.repeat(32), isDeploy: false }
    };

    expect(
      resolveParkedSwapPayload({ kind: 'cancelled' }, withApproval, false)
    ).toBeNull();
  });
});

const pendingApproval = { hash: 'ab'.repeat(32), isDeploy: false };
const parkedWithApproval: ILedgerSwapPayload = {
  ...parkedSwap,
  pendingApproval
};
const terms = { trade, slippage: 1.5 };

describe('isSameSwapTerms', () => {
  it('holds across a requote', () => {
    const requoted: ISwapQuotedTrade = {
      ...trade,
      secondToken: {
        ...trade.secondToken,
        amountRaw: '1900000000000000000000'
      },
      path: ['0'.repeat(64), 'a'.repeat(64), 'f'.repeat(64)]
    };

    expect(isSameSwapTerms(terms, { ...terms, trade: requoted })).toBe(true);
  });

  it.each<[string, { trade: ISwapQuotedTrade; slippage: number }]>([
    [
      'pay token',
      {
        ...terms,
        trade: {
          ...trade,
          firstToken: { ...trade.firstToken, packageHash: 'c'.repeat(64) }
        }
      }
    ],
    [
      'receive token',
      {
        ...terms,
        trade: {
          ...trade,
          secondToken: { ...trade.secondToken, packageHash: 'c'.repeat(64) }
        }
      }
    ],
    [
      'pay amount',
      {
        ...terms,
        trade: {
          ...trade,
          firstToken: { ...trade.firstToken, amountRaw: '500000000001' }
        }
      }
    ],
    ['slippage', { ...terms, slippage: 50 }]
  ])('does not hold when the %s changes', (_, next) => {
    expect(isSameSwapTerms(terms, next)).toBe(false);
  });
});

describe('resolveApprovalToCarry', () => {
  it('carries the approval into the same trade', () => {
    expect(resolveApprovalToCarry(parkedWithApproval, terms)).toEqual(
      pendingApproval
    );
  });

  it('carries the approval into a requote of the same trade', () => {
    const requoted: ISwapQuotedTrade = {
      ...trade,
      secondToken: {
        ...trade.secondToken,
        amountRaw: '1900000000000000000000'
      },
      path: ['0'.repeat(64), 'a'.repeat(64), 'f'.repeat(64)]
    };

    expect(
      resolveApprovalToCarry(parkedWithApproval, { ...terms, trade: requoted })
    ).toEqual(pendingApproval);
  });

  it.each<[string, { trade: ISwapQuotedTrade; slippage: number }]>([
    [
      'pay token',
      {
        ...terms,
        trade: {
          ...trade,
          firstToken: { ...trade.firstToken, packageHash: 'c'.repeat(64) }
        }
      }
    ],
    [
      'receive token',
      {
        ...terms,
        trade: {
          ...trade,
          secondToken: { ...trade.secondToken, packageHash: 'c'.repeat(64) }
        }
      }
    ],
    [
      'pay amount',
      {
        ...terms,
        trade: {
          ...trade,
          firstToken: { ...trade.firstToken, amountRaw: '500000000001' }
        }
      }
    ],
    ['slippage', { ...terms, slippage: 50 }]
  ])('drops the approval when the %s changes', (_, next) => {
    expect(resolveApprovalToCarry(parkedWithApproval, next)).toBeUndefined();
  });

  it('has nothing to carry from an empty park, a wrap or a swap without an approval', () => {
    expect(resolveApprovalToCarry(null, terms)).toBeUndefined();
    expect(resolveApprovalToCarry(parkedWrap, terms)).toBeUndefined();
    expect(resolveApprovalToCarry(parkedSwap, terms)).toBeUndefined();
  });
});

describe('isParkedFor', () => {
  it('is false when no swap run has started', () => {
    expect(isParkedFor(parkedSwap, null)).toBe(false);
  });

  it('is false for an empty park or a parked wrap', () => {
    expect(isParkedFor(null, terms)).toBe(false);
    expect(isParkedFor(parkedWrap, terms)).toBe(false);
  });
});

describe('withoutPendingApproval', () => {
  it('drops only the approval', () => {
    expect(withoutPendingApproval(parkedWithApproval)).toEqual(parkedSwap);
    expect(withoutPendingApproval(parkedWithApproval)).not.toHaveProperty(
      'pendingApproval'
    );
  });
});
