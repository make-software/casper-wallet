import type { ITxSignatureRequestCsprAmount } from 'casper-wallet-core';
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
