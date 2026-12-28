import type {
  ITxSignatureRequestAuctionAction,
  ITxSignatureRequestCasperMarketAction,
  ITxSignatureRequestCep18Action
} from 'casper-wallet-core';

import { CsprMarketDeployEntryPoint } from '@src/constants';

/** False when core marked the action's amount unreadable; its amount strings are then 'N/A'. */
export const shouldShowActionAmount = (
  action:
    | ITxSignatureRequestCep18Action
    | ITxSignatureRequestAuctionAction
    | ITxSignatureRequestCasperMarketAction
): boolean => !action.isAmountUnknown;

/** Whether a CSPR.market call may carry a price that its card does not show. */
export const isMarketPriceHidden = ({
  entryPoint,
  formattedDecimalAmount
}: ITxSignatureRequestCasperMarketAction): boolean => {
  switch (entryPoint) {
    case CsprMarketDeployEntryPoint.delist_token:
    case CsprMarketDeployEntryPoint.cancel_offer:
      return false;
    case CsprMarketDeployEntryPoint.make_offer:
    case CsprMarketDeployEntryPoint.accept_offer:
      // The card's own condition for drawing the amount row.
      return !Number(formattedDecimalAmount);
    default:
      return true;
  }
};
