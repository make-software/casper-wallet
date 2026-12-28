import type {
  AccountKeyType,
  IAccountInfo,
  ITxSignatureRequestAuctionAction
} from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

export interface IAuctionParty {
  label: 'Current key' | 'New key' | 'Bidder' | 'Validator';
  key: string;
  keyType: Maybe<AccountKeyType>;
  accountInfo: Maybe<IAccountInfo>;
}

/** Core reports a native call by its enum name (`AddBid`); a contract call already reads `add_bid`. */
export const getAuctionEntryPointName = (entryPoint: string): string =>
  entryPoint.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();

/** The keys neither the history card nor the reservations draw. */
export const getAuctionParties = (
  action: ITxSignatureRequestAuctionAction
): IAuctionParty[] => {
  const from = (label: IAuctionParty['label']): IAuctionParty[] =>
    action.fromValidator
      ? [
          {
            label,
            key: action.fromValidator,
            keyType: action.fromValidatorKeyType,
            accountInfo: action.fromValidatorAccountInfo
          }
        ]
      : [];
  const to = (label: IAuctionParty['label']): IAuctionParty[] =>
    action.toValidator
      ? [
          {
            label,
            key: action.toValidator,
            keyType: action.toValidatorKeyType,
            accountInfo: action.toValidatorAccountInfo
          }
        ]
      : [];

  switch (getAuctionEntryPointName(action.entryPoint)) {
    case 'change_bid_public_key':
      return [...from('Current key'), ...to('New key')];
    case 'add_bid':
    case 'withdraw_bid':
      return to('Bidder');
    case 'activate_bid':
      return to('Validator');
    default:
      return [];
  }
};
