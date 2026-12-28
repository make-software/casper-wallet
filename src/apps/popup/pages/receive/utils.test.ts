import type { ITokenWithFiatBalance } from 'casper-wallet-core';

import { NATIVE_CSPR_TOKEN_ID } from '@libs/entities/Token';

import { getReceiveBalance } from './utils';

const FAKE = 'ab'.repeat(32);
const TWIN = 'cd'.repeat(32);

const cep18 = (contractPackageHash: string, formattedDecimalBalance: string) =>
  ({
    contractPackageHash,
    name: 'Casper',
    symbol: 'CSPR',
    formattedDecimalBalance
  }) as ITokenWithFiatBalance;

const tokens = [cep18(FAKE, '7'), cep18(TWIN, '9')];

describe('getReceiveBalance', () => {
  it('shows the liquid balance for native CSPR', () => {
    expect(
      getReceiveBalance({ id: NATIVE_CSPR_TOKEN_ID }, '2500000000', tokens)
    ).toBe('2.5');
  });

  it("shows a contract token's own balance when its symbol is CSPR", () => {
    expect(
      getReceiveBalance(
        { id: FAKE, contractPackageHash: FAKE },
        '2500000000',
        tokens
      )
    ).toBe('7');
  });

  it.each([
    ['native without a balance', { id: NATIVE_CSPR_TOKEN_ID }],
    ['a token that is not in the list', { id: 'ef'.repeat(32) }],
    ['no token', null]
  ])('shows 0 for %s', (_, token) => {
    expect(getReceiveBalance(token, undefined, tokens)).toBe('0');
  });
});
