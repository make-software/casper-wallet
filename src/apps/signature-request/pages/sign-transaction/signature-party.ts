import type {
  IAccountInfo,
  ITxSignatureRequestNFTAction
} from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

export interface ISignatureParty {
  label: 'to' | 'from' | 'spender' | 'owned by';
  key: string;
  accountInfo: Maybe<IAccountInfo>;
}

export const getNftOwnerParty = (
  action: ITxSignatureRequestNFTAction
): ISignatureParty | null =>
  action.ownerKey
    ? {
        label: 'owned by',
        key: action.ownerKey,
        accountInfo: action.ownerAccountInfo
      }
    : null;
