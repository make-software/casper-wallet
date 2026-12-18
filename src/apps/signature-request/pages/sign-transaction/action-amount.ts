import type {
  ITxSignatureRequestAuctionAction,
  ITxSignatureRequestCasperMarketAction,
  ITxSignatureRequestCep18Action
} from 'casper-wallet-core';

/** False when core marked the action's amount unreadable; its amount strings are then 'N/A'. */
export const shouldShowActionAmount = (
  action:
    | ITxSignatureRequestCep18Action
    | ITxSignatureRequestAuctionAction
    | ITxSignatureRequestCasperMarketAction
): boolean => !action.isAmountUnknown;
