import type {
  ITxSignatureRequestBurn,
  ITxSignatureRequestCsprAmount
} from 'casper-wallet-core';

import {
  formatCsprAmountText,
  getAttachedValueText,
  getBurnRows,
  getSpendingLimitText
} from './cspr-amount-text';

const identity = (key: string) => key;

const limit = (
  formattedDecimalAmount: string,
  fiatAmount: string
): ITxSignatureRequestCsprAmount => ({
  amount: '0',
  decimalAmount: formattedDecimalAmount,
  formattedDecimalAmount,
  fiatAmount,
  decimals: 9,
  symbol: 'CSPR'
});

describe('formatCsprAmountText', () => {
  it('adds the fiat value when known', () => {
    expect(formatCsprAmountText('10', '$0.20')).toBe('10 CSPR ($0.20)');
  });

  it('omits an empty fiat value', () => {
    expect(formatCsprAmountText('10', '')).toBe('10 CSPR');
  });
});

describe('getSpendingLimitText', () => {
  it.each([
    ['with fiat', limit('10', '$0.20'), '10 CSPR ($0.20)'],
    ['without a rate', limit('10', ''), '10 CSPR'],
    ['at zero', limit('0', ''), '0 CSPR']
  ])('formats a limit %s', (_, value, expected) => {
    expect(getSpendingLimitText(value, identity)).toBe(expected);
  });

  it('says there is no limit under custom payment', () => {
    expect(getSpendingLimitText(null, key => `T:${key}`)).toBe(
      'T:No limit (custom payment)'
    );
  });
});

describe('getBurnRows', () => {
  const burn = (
    fiatAmount: string,
    sourcePurse: string | null
  ): ITxSignatureRequestBurn => ({ ...limit('5', fiatAmount), sourcePurse });

  it('names the main purse when no source purse is given', () => {
    expect(getBurnRows(burn('$0.10', null), identity)).toEqual({
      amount: '5 CSPR ($0.10)',
      source: 'from your main purse',
      sourcePurse: null
    });
  });

  it('returns another source purse for drawing as a URef', () => {
    const sourcePurse = `uref-${'ab'.repeat(32)}-007`;

    expect(getBurnRows(burn('', sourcePurse), identity)).toEqual({
      amount: '5 CSPR',
      source: null,
      sourcePurse
    });
  });

  it('has no rows without a burn', () => {
    expect(getBurnRows(null, identity)).toBeNull();
  });
});

describe('getAttachedValueText', () => {
  it.each([
    ['with fiat', '3000000000', '3', '$0.06', '3 CSPR ($0.06)'],
    ['without a rate', '3000000000', '3', '', '3 CSPR']
  ])(
    'formats an attached value %s',
    (_, attachedValue, formattedAttachedValue, attachedValueFiat, expected) => {
      expect(
        getAttachedValueText({
          attachedValue,
          formattedAttachedValue,
          attachedValueFiat
        })
      ).toBe(expected);
    }
  );

  it('has no text without an attached value', () => {
    expect(
      getAttachedValueText({
        attachedValue: null,
        formattedAttachedValue: null,
        attachedValueFiat: null
      })
    ).toBeNull();
  });
});
