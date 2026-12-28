import type { ITokenWithFiatBalance } from 'casper-wallet-core';

import { formatCep18Tokens } from './utils';

const HASH = 'ab'.repeat(32);

const cep18 = (overrides: Partial<ITokenWithFiatBalance> = {}) =>
  ({
    contractPackageHash: HASH,
    name: 'Some Token',
    symbol: 'SMT',
    decimals: 9,
    balance: '1000000000',
    formattedDecimalBalance: '1',
    formattedFiatBalance: '$2.00',
    fiatBalance: '2',
    iconUrl: 'https://example.com/a.png',
    ...overrides
  }) as ITokenWithFiatBalance;

const format = (overrides?: Partial<ITokenWithFiatBalance>) =>
  formatCep18Tokens([cep18(overrides)])![0];

describe('formatCep18Tokens', () => {
  it('leaves an ordinary token as it is', () => {
    expect(format()).toMatchObject({
      id: HASH,
      contractPackageHash: HASH,
      name: 'Some Token',
      symbol: 'SMT',
      amountFiat: '$2.00',
      icon: 'https://example.com/a.png'
    });
  });

  it("keeps the name and symbol of a token called 'Casper'", () => {
    expect(format({ name: 'Casper', symbol: 'CSPR' })).toMatchObject({
      id: HASH,
      name: 'Casper',
      symbol: 'CSPR'
    });
  });

  it.each([null, '', '/assets/icons/casper.svg', 'assets/icons/casper.svg'])(
    'falls back to the contract icon for %p',
    iconUrl => {
      expect(format({ iconUrl }).icon).toBe(
        'assets/icons/cep18-contract-icon.svg'
      );
    }
  );
});
