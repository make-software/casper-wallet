import type { ITxSignatureRequestCep18Action } from 'casper-wallet-core';

import { shouldShowActionAmount } from '@signature-request/pages/sign-transaction/action-amount';
import type { ISignatureParty } from '@signature-request/pages/sign-transaction/signature-party';

export interface ICep18SignatureRows {
  amountLabel: 'of' | 'for' | 'by';
  amount: { value: string; symbol: string; fiat: string } | null;
  counterparty: ISignatureParty | null;
  owner: ISignatureParty | null;
  hasOtherArgs: boolean;
}

interface IEntryPointLabels {
  amount: ICep18SignatureRows['amountLabel'];
  recipient: ISignatureParty['label'] | null;
  owner: ISignatureParty['label'] | null;
}

const ENTRY_POINT_LABELS: Record<string, IEntryPointLabels> = {
  transfer: { amount: 'of', recipient: 'to', owner: null },
  transfer_from: { amount: 'of', recipient: 'to', owner: 'from' },
  approve: { amount: 'for', recipient: 'spender', owner: null },
  increase_allowance: { amount: 'by', recipient: 'spender', owner: null },
  decrease_allowance: { amount: 'by', recipient: 'spender', owner: null },
  mint: { amount: 'of', recipient: 'to', owner: null },
  // Core reports the burned tokens' owner as the recipient too; it is listed once.
  burn: { amount: 'of', recipient: null, owner: 'owned by' }
};

export const getCep18SignatureRows = (
  action: ITxSignatureRequestCep18Action
): ICep18SignatureRows => {
  const labels = ENTRY_POINT_LABELS[action.entryPoint.toLowerCase()];
  const { recipientKey, ownerKey } = action;

  return {
    amountLabel: labels?.amount ?? 'of',
    // Core drops `amount` from `args` on every entry point, so it can only be shown here.
    amount: shouldShowActionAmount(action)
      ? {
          value: action.formattedDecimalAmount,
          symbol: action.symbol,
          fiat: action.fiatAmount
        }
      : null,
    counterparty:
      labels?.recipient && recipientKey
        ? {
            label: labels.recipient,
            key: recipientKey,
            keyType: action.recipientKeyType,
            accountInfo: action.recipientAccountInfo
          }
        : null,
    owner:
      labels?.owner && ownerKey
        ? {
            label: labels.owner,
            key: ownerKey,
            keyType: action.ownerKeyType,
            accountInfo: action.ownerAccountInfo
          }
        : null,
    hasOtherArgs: Object.keys(action.args).length > 0
  };
};
