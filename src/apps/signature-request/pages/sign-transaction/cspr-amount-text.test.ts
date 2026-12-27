import type { ITxSignatureRequestCsprAmount } from 'casper-wallet-core';

import { formatCsprAmountText, getSpendingLimitText } from './cspr-amount-text';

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
