import type { ITxSignatureRequestNFTAction } from 'casper-wallet-core';

import { getNftOwnerParty } from './signature-party';

const B = 'bb'.repeat(32);

const action = (overrides: Partial<ITxSignatureRequestNFTAction>) =>
  ({
    ownerKey: null,
    ownerKeyType: null,
    ownerAccountInfo: null,
    ...overrides
  }) as ITxSignatureRequestNFTAction;

describe('getNftOwnerParty', () => {
  it('returns the owner the token moves from', () => {
    expect(
      getNftOwnerParty(action({ ownerKey: B, ownerKeyType: 'publicKey' }))
    ).toEqual({
      label: 'owned by',
      key: B,
      keyType: 'publicKey',
      accountInfo: null
    });
  });

  it('carries the key type of a contract owner', () => {
    expect(
      getNftOwnerParty(action({ ownerKey: B, ownerKeyType: 'contractHash' }))
    ).toHaveProperty('keyType', 'contractHash');
  });

  it('returns null without an owner', () => {
    expect(getNftOwnerParty(action({ ownerKey: null }))).toBeNull();
  });
});
