import { NATIVE_CSPR_TOKEN_ID, isNativeCsprToken } from './Token';

const HASH = 'ab'.repeat(32);

describe('isNativeCsprToken', () => {
  it('accepts the native token', () => {
    expect(isNativeCsprToken({ id: NATIVE_CSPR_TOKEN_ID })).toBe(true);
  });

  it.each([
    ['a CEP-18 token', { id: HASH, contractPackageHash: HASH }],
    [
      'the native id with a contract package hash',
      { id: NATIVE_CSPR_TOKEN_ID, contractPackageHash: HASH }
    ],
    ['a token with neither', { id: '', contractPackageHash: '' }],
    ['null', null],
    ['undefined', undefined]
  ])('rejects %s', (_, token) => {
    expect(isNativeCsprToken(token)).toBe(false);
  });
});
