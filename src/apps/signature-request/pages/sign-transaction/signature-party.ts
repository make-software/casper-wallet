import type {
  AccountKeyType,
  IAccountInfo,
  ITxSignatureRequestNFTAction
} from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

export interface ISignatureParty {
  label: 'to' | 'from' | 'spender' | 'owned by';
  key: string;
  keyType: Maybe<AccountKeyType>;
  accountInfo: Maybe<IAccountInfo>;
}

export const getNftOwnerParty = (
  action: ITxSignatureRequestNFTAction
): ISignatureParty | null =>
  action.ownerKey
    ? {
        label: 'owned by',
        key: action.ownerKey,
        keyType: action.ownerKeyType,
        accountInfo: action.ownerAccountInfo
      }
    : null;
