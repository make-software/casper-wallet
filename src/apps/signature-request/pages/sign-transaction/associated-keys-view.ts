import type {
  AssociatedKeyChangeKind,
  IAssociatedKeyChange,
  IAssociatedKeysThresholdChange,
  ITxSignatureRequestAssociatedKeysAction,
  ITxSignatureRequestUnknownContractAction
} from 'casper-wallet-core';
import { getAccountHashFromPublicKey } from 'casper-wallet-core/src/utils/casperSdk/accountHash';

import { isEqualCaseInsensitive } from '@src/utils';

import { showInvisibleCharacters } from '@signature-request/pages/sign-transaction/visible-text';

export const ASSOCIATED_KEYS_WARNING =
  'This request changes which keys control your account. Sign it only if you started it yourself.';

export const ASSOCIATED_KEYS_STATE_UNKNOWN_NOTE =
  'The current keys of this account could not be loaded. Keys the account has now may be missing from this list and may be removed, and listed keys may be new. Weights and thresholds may also differ from the current ones.';

export const ASSOCIATED_KEY_CHANGE_LABEL: Record<
  AssociatedKeyChangeKind,
  string
> = {
  added: 'New key',
  updated: 'Weight changed',
  unchanged: 'No change',
  omitted: 'May be removed',
  unknown: ''
};

export function formatAssociatedKeyWeight(change: IAssociatedKeyChange) {
  if (change.kind === 'updated') {
    return `${change.currentWeight} → ${change.weight}`;
  }

  return String(change.weight ?? change.currentWeight);
}

export function formatAssociatedKeysThreshold(
  threshold: IAssociatedKeysThresholdChange
) {
  const { value, currentValue } = threshold;

  return currentValue === null || currentValue === value
    ? String(value)
    : `${currentValue} → ${value}`;
}

export function getAssociatedKeysTitle(
  action: ITxSignatureRequestAssociatedKeysAction
) {
  if (action.keysUpdate) {
    return 'Update account keys';
  }

  return showInvisibleCharacters(action.entryPoint) || 'Update account';
}

/** Whether a saved public key or account hash belongs to the account `accountHash`. */
export function isSavedKeyOfAccount(savedKey: string, accountHash: string) {
  if (isEqualCaseInsensitive(savedKey, accountHash)) {
    return true;
  }

  try {
    return isEqualCaseInsensitive(
      getAccountHashFromPublicKey(savedKey),
      accountHash
    );
  } catch {
    return false;
  }
}

// The contract's own arguments, then those of a single-key call.
const KEY_CHANGE_ARGS = [
  'keys',
  'weights',
  'deployment_threshold',
  'key_management_threshold',
  'account',
  'weight'
];

/** Takes entries because an object always lists number-like names first. */
export function putKeyChangeArgsFirst<T>(args: [string, T][]): [string, T][] {
  return [
    ...KEY_CHANGE_ARGS.flatMap(name => args.filter(([key]) => key === name)),
    ...args.filter(([key]) => !KEY_CHANGE_ARGS.includes(key))
  ];
}

export function toGenericContractAction(
  action: ITxSignatureRequestAssociatedKeysAction
): ITxSignatureRequestUnknownContractAction {
  return {
    type: 'UNKNOWN',
    contractName: action.contractName,
    contractPackageHash: action.contractPackageHash,
    contractHash: action.contractHash,
    contractLink: action.contractLink,
    entryPoint: action.entryPoint,
    nativeEntryPoint: null,
    iconUrl: null,
    args: action.args,
    namedKey: null,
    burn: null
  };
}
