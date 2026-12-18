import type {
  AssociatedKeyChangeKind,
  IAccountInfo,
  IAssociatedKeyChange,
  IAssociatedKeysThresholdChange,
  ITxSignatureRequestAccountAuthority,
  ITxSignatureRequestAssociatedKeysAction,
  ITxSignatureRequestUnknownContractAction
} from 'casper-wallet-core';

export const ASSOCIATED_KEYS_WARNING =
  'This request changes which keys control your account. Sign it only if you started it yourself.';

export const ASSOCIATED_KEYS_STATE_UNKNOWN_NOTE =
  'The current keys of this account could not be loaded, so changes are not marked.';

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

  return action.entryPoint || 'Update account';
}

export const shouldShowAssociatedKeysWarning = (
  accountAuthority: readonly ITxSignatureRequestAccountAuthority[]
) => accountAuthority.length === 0;

/** Owner-chosen names for display beside the hash; null when there are none. */
export function getAssociatedKeyOwnerLabel(accountInfo: IAccountInfo | null) {
  const parts = [accountInfo?.name, accountInfo?.csprName].filter(Boolean);

  return parts.length ? parts.join(' · ') : null;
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
