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

  it.each([
    ['Casper', 'CSPR', 'Casper (CEP-18)', 'CSPR (CEP-18)'],
    [' casper ', 'cspr', 'casper (CEP-18)', 'cspr (CEP-18)'],
    ['CSPR', 'ABC', 'CSPR (CEP-18)', 'ABC'],
    ['Wrapped CSPR', 'WCSPR', 'Wrapped CSPR', 'WCSPR']
  ])('labels %s / %s as %s / %s', (name, symbol, shownName, shownSymbol) => {
    expect(format({ name, symbol })).toMatchObject({
      id: HASH,
      name: shownName,
      symbol: shownSymbol
    });
  });

  it.each([
    ['CSPR\u200B', 'CSPR (CEP-18)'],
    ['CSPR\u200D', 'CSPR (CEP-18)'],
    ['CSPR\u2060', 'CSPR (CEP-18)'],
    ['CSPR\u200F', 'CSPR (CEP-18)'],
    ['CSPR \u200B', 'CSPR (CEP-18)'],
    ['CS\u200BPR', 'CSPR (CEP-18)'],
    ['CS\u00ADPR', 'CSPR (CEP-18)'],
    ['Cas\u200Bper', 'Casper (CEP-18)'],
    // a direction override would otherwise render the mark backwards
    ['CSPR\u202E', 'CSPR (CEP-18)'],
    ['CSPR\u2800', 'CSPR (CEP-18)'],
    ['\uFF23\uFF33\uFF30\uFF32', '\uFF23\uFF33\uFF30\uFF32 (CEP-18)']
  ])('marks %j, which reads as native CSPR', (label, shown) => {
    expect(format({ name: label, symbol: label })).toMatchObject({
      name: shown,
      symbol: shown
    });
  });

  it.each([
    ['\u202ERPSC', 'RPSC'],
    ['\u202Erepsac', 'repsac'],
    ...[
      '\u061C',
      '\u200E',
      '\u200F',
      '\u202A',
      '\u202B',
      '\u202C',
      '\u202D',
      '\u202E',
      '\u2066',
      '\u2067',
      '\u2068',
      '\u2069'
    ].map(control => [`A${control}BC`, 'ABC'])
  ])('shows %j without its direction controls', (label, shown) => {
    expect(format({ name: label, symbol: label })).toMatchObject({
      name: shown,
      symbol: shown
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
