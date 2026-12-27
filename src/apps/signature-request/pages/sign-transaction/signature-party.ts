import type { IAccountInfo } from 'casper-wallet-core';
import type { Maybe } from 'casper-wallet-core/src/typings/common';

export interface ISignatureParty {
  label: 'to' | 'from' | 'spender' | 'owned by';
  key: string;
  accountInfo: Maybe<IAccountInfo>;
}
