import type {
  AccountKeyType,
  IAccountInfo,
  ITxSignatureRequestNFTAction
} from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

import { NftDeployEntryPoint } from '@src/constants';

import { isSavedKeyOfAccount } from '@signature-request/pages/sign-transaction/associated-keys-view';

export interface ISignatureParty {
  label: 'to' | 'from' | 'spender' | 'owned by';
  key: string;
  keyType: Maybe<AccountKeyType>;
  accountInfo: Maybe<IAccountInfo>;
}

const TRANSFER_ENTRY_POINTS: string[] = [
  NftDeployEntryPoint.transfer,
  NftDeployEntryPoint.transfer_from,
  NftDeployEntryPoint.safe_transfer_from
];

/** Whether the card's "from" row, drawn for transfers only, already names this owner. */
export const isNftSentBySigner = (
  { entryPoint, ownerKey }: ITxSignatureRequestNFTAction,
  signingKey: string
): boolean =>
  TRANSFER_ENTRY_POINTS.includes(entryPoint.toLowerCase()) &&
  ownerKey !== null &&
  isSavedKeyOfAccount(signingKey, ownerKey);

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
