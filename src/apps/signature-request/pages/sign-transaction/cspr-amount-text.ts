import type {
  ITxSignatureRequestBurn,
  ITxSignatureRequestCsprAmount,
  ITxSignatureRequestWasmProxyAction
} from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

export const formatCsprAmountText = (
  formattedDecimalAmount: string,
  fiatAmount: string
): string =>
  `${formattedDecimalAmount} CSPR${fiatAmount ? ` (${fiatAmount})` : ''}`;

export const getSpendingLimitText = (
  spendingLimit: Maybe<ITxSignatureRequestCsprAmount>,
  translate: (key: string) => string
): string =>
  spendingLimit
    ? formatCsprAmountText(
        spendingLimit.formattedDecimalAmount,
        spendingLimit.fiatAmount
      )
    : translate('No limit (custom payment)');

export const getAttachedValueText = (
  action: Pick<
    ITxSignatureRequestWasmProxyAction,
    'attachedValue' | 'formattedAttachedValue' | 'attachedValueFiat'
  >
): string | null =>
  action.attachedValue === null
    ? null
    : formatCsprAmountText(
        action.formattedAttachedValue ?? '',
        action.attachedValueFiat ?? ''
      );

export interface IBurnRows {
  amount: string;
  source: string | null;
  sourcePurse: string | null;
}

export const getBurnRows = (
  burn: Maybe<ITxSignatureRequestBurn>,
  translate: (key: string) => string
): IBurnRows | null =>
  burn
    ? {
        amount: formatCsprAmountText(
          burn.formattedDecimalAmount,
          burn.fiatAmount
        ),
        source: burn.sourcePurse ? null : translate('from your main purse'),
        sourcePurse: burn.sourcePurse
      }
    : null;
