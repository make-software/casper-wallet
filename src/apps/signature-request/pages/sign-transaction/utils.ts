import type { ITxSignatureRequestPayment } from 'casper-wallet-core';

import {
  ISignatureRequestRecordFeeValue,
  TxCommonDetailsKeys
} from './signature-request-content';

export const mapTxKeyToLabel: Record<TxCommonDetailsKeys, string> = {
  expires: 'Expires',
  fee: 'Transaction payment',
  memo: 'Transaction ID',
  network: 'Network',
  sender: 'Sender',
  txHash: 'Transaction hash'
};

export const getFeeRecord = (
  payment: ITxSignatureRequestPayment,
  translate: (key: string) => string
): ISignatureRequestRecordFeeValue => {
  switch (payment.kind) {
    case 'amount':
      return {
        feeValue: payment.formattedDecimalAmount,
        feeSuffix: ` CSPR${payment.fiatAmount ? ` (${payment.fiatAmount})` : ''}`
      };
    case 'fixed':
      return { feeValue: translate('Set by the network'), feeSuffix: '' };
    case 'prepaid':
      return { feeValue: translate('Prepaid'), feeSuffix: '' };
    case 'unknown':
      switch (payment.reason) {
        case 'customPayment':
          return {
            feeValue: translate('Set by payment code'),
            feeSuffix: ''
          };
        case 'unreadableAmount':
          return { feeValue: translate('Unknown'), feeSuffix: '' };
      }
  }
};

/** English key of the fee tooltip; the caller translates it. */
export const getFeeTooltip = (payment: ITxSignatureRequestPayment): string => {
  switch (payment.kind) {
    case 'amount':
      return 'The most this transaction can be charged. The network may charge less.';
    case 'fixed':
      return 'The network sets this transaction’s cost from its size and type.';
    case 'prepaid':
      return 'This transaction’s cost was paid in advance.';
    case 'unknown':
      switch (payment.reason) {
        case 'customPayment':
          return 'This transaction pays with its own payment code, so Casper Wallet can’t tell what it will cost.';
        case 'unreadableAmount':
          return 'Casper Wallet couldn’t read this transaction’s payment.';
      }
  }
};
