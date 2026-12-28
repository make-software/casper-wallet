import type {
  IAssociatedKeyChange,
  ITxSignatureRequestAssociatedKeysAction
} from 'casper-wallet-core';

import {
  ASSOCIATED_KEY_CHANGE_LABEL,
  formatAssociatedKeyWeight,
  formatAssociatedKeysThreshold,
  getAssociatedKeysTitle,
  isSavedKeyOfAccount,
  toGenericContractAction
} from './associated-keys-view';

const HASH = 'aa'.repeat(32);

const key = (
  change: Omit<IAssociatedKeyChange, 'accountHash' | 'accountInfo'>
) =>
  ({ accountHash: HASH, accountInfo: null, ...change }) as IAssociatedKeyChange;

const action = (
  overrides: Partial<ITxSignatureRequestAssociatedKeysAction> = {}
): ITxSignatureRequestAssociatedKeysAction => ({
  type: 'ASSOCIATED_KEYS',
  contractName: 'Associated Key Manager',
  contractPackageHash: 'ff'.repeat(32),
  contractHash: null,
  contractLink: 'https://testnet.cspr.live/contract-package/ff',
  entryPoint: 'set_associated_keys',
  args: {},
  keysUpdate: null,
  ...overrides
});

describe('formatAssociatedKeyWeight', () => {
  it('shows the old and the new weight of an updated key', () => {
    expect(
      formatAssociatedKeyWeight(
        key({ kind: 'updated', weight: 3, currentWeight: 1 })
      )
    ).toBe('1 → 3');
  });

  it('shows the weight of an added key', () => {
    expect(
      formatAssociatedKeyWeight(
        key({ kind: 'added', weight: 1, currentWeight: null })
      )
    ).toBe('1');
  });

  it('shows the weight of an unchanged key once', () => {
    expect(
      formatAssociatedKeyWeight(
        key({ kind: 'unchanged', weight: 1, currentWeight: 1 })
      )
    ).toBe('1');
  });

  it('shows the current weight of an omitted key', () => {
    expect(
      formatAssociatedKeyWeight(
        key({ kind: 'omitted', weight: null, currentWeight: 2 })
      )
    ).toBe('2');
  });

  it('shows the requested weight when the account state is unknown', () => {
    expect(
      formatAssociatedKeyWeight(
        key({ kind: 'unknown', weight: 5, currentWeight: null })
      )
    ).toBe('5');
  });
});

describe('formatAssociatedKeysThreshold', () => {
  it('shows both values when the threshold changes', () => {
    expect(formatAssociatedKeysThreshold({ value: 2, currentValue: 1 })).toBe(
      '1 → 2'
    );
  });

  it('shows one value when the threshold stays', () => {
    expect(formatAssociatedKeysThreshold({ value: 2, currentValue: 2 })).toBe(
      '2'
    );
  });

  it('shows the requested value when the current one is unknown', () => {
    expect(
      formatAssociatedKeysThreshold({ value: 2, currentValue: null })
    ).toBe('2');
  });
});

describe('ASSOCIATED_KEY_CHANGE_LABEL', () => {
  it('labels every change kind', () => {
    expect(ASSOCIATED_KEY_CHANGE_LABEL).toEqual({
      added: 'New key',
      updated: 'Weight changed',
      unchanged: 'No change',
      omitted: 'May be removed',
      unknown: ''
    });
  });
});

describe('getAssociatedKeysTitle', () => {
  it('names a decoded request', () => {
    const keysUpdate = {
      keys: [],
      deploymentThreshold: { value: 1, currentValue: null },
      keyManagementThreshold: { value: 1, currentValue: null },
      isCurrentStateKnown: false
    } as const;

    expect(getAssociatedKeysTitle(action({ keysUpdate }))).toBe(
      'Update account keys'
    );
  });

  it('uses the entry point of an undecoded request', () => {
    expect(
      getAssociatedKeysTitle(action({ entryPoint: 'add_associated_key' }))
    ).toBe('add_associated_key');
  });

  it('shows the invisible characters of an entry point', () => {
    expect(
      getAssociatedKeysTitle(
        action({ entryPoint: 'set_associated_keys\u200B' })
      )
    ).toBe('set_associated_keys\\u200B');
  });

  it('falls back to a generic title without an entry point', () => {
    expect(getAssociatedKeysTitle(action({ entryPoint: '' }))).toBe(
      'Update account'
    );
  });
});

describe('isSavedKeyOfAccount', () => {
  it('matches a bare account hash in any case', () => {
    expect(isSavedKeyOfAccount(HASH.toUpperCase(), HASH)).toBe(true);
  });

  it('does not match the public key of another account', () => {
    expect(isSavedKeyOfAccount(`01${'11'.repeat(32)}`, HASH)).toBe(false);
  });

  it('does not match or throw on a value that is not a public key', () => {
    expect(isSavedKeyOfAccount('01abc', HASH)).toBe(false);
  });
});

describe('toGenericContractAction', () => {
  it('presents the action as an unknown contract call with the same data', () => {
    const args = { weight: { type: 'number' as const, value: '255' } };
    const source = action({ entryPoint: 'add_associated_key', args });

    expect(toGenericContractAction(source)).toEqual({
      type: 'UNKNOWN',
      contractName: source.contractName,
      contractPackageHash: source.contractPackageHash,
      contractHash: source.contractHash,
      contractLink: source.contractLink,
      entryPoint: 'add_associated_key',
      nativeEntryPoint: null,
      iconUrl: null,
      args,
      namedKey: null,
      burn: null
    });
  });
});
