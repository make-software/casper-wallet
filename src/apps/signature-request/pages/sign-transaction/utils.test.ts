import type { ITxSignatureRequestPayment } from 'casper-wallet-core';

import { getFeeRecord, getFeeTooltip } from './utils';

const identity = (key: string) => key;

const amount = (fiatAmount: string): ITxSignatureRequestPayment => ({
  kind: 'amount',
  amount: '2500000000',
  decimalAmount: '2.5',
  formattedDecimalAmount: '2.5',
  fiatAmount,
  decimals: 9,
  symbol: 'CSPR',
  gasPriceTolerance: 1,
  gasPriceMultiplier: 1,
  gasLimit: '2500000000'
});

const nonAmount: [string, ITxSignatureRequestPayment, string, string][] = [
  [
    'fixed',
    { kind: 'fixed', gasPriceTolerance: 1, additionalComputationFactor: 0 },
    'Set by the network',
    'The network sets this transaction’s cost from its size and type.'
  ],
  [
    'prepaid',
    { kind: 'prepaid', receipt: 'ab' },
    'Prepaid',
    'This transaction’s cost was paid in advance.'
  ],
  [
    'custom payment',
    { kind: 'unknown', reason: 'customPayment' },
    'Set by payment code',
    'This transaction pays with its own payment code, so Casper Wallet can’t tell what it will cost.'
  ],
  [
    'unreadable amount',
    { kind: 'unknown', reason: 'unreadableAmount' },
    'Unknown',
    'Casper Wallet couldn’t read this transaction’s payment.'
  ]
];

describe('getFeeRecord', () => {
  it('shows the maximum fee with its fiat value', () => {
    expect(getFeeRecord(amount('$0.05'), identity)).toEqual({
      feeValue: '2.5',
      feeSuffix: ' CSPR ($0.05)'
    });
  });

  it('shows the maximum fee without a fiat value when no rate is known', () => {
    expect(getFeeRecord(amount(''), identity)).toEqual({
      feeValue: '2.5',
      feeSuffix: ' CSPR'
    });
  });

  it.each(nonAmount)('shows %s without a CSPR suffix', (_, payment, value) => {
    expect(getFeeRecord(payment, identity)).toEqual({
      feeValue: value,
      feeSuffix: ''
    });
  });

  it('translates the non-amount value', () => {
    expect(
      getFeeRecord({ kind: 'prepaid', receipt: 'ab' }, key => `T:${key}`)
        .feeValue
    ).toBe('T:Prepaid');
  });
});

describe('getFeeTooltip', () => {
  it('describes a known amount as the most that can be charged', () => {
    expect(getFeeTooltip(amount(''))).toBe(
      'The most this transaction can be charged. The network may charge less.'
    );
  });

  it.each(nonAmount)('describes %s', (_, payment, __, tooltip) => {
    expect(getFeeTooltip(payment)).toBe(tooltip);
  });
});
