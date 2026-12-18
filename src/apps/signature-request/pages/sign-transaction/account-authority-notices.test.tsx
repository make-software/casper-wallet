import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import {
  AccountAuthorityNotices,
  getAccountAuthorityNotices
} from './account-authority-notices';

jest.mock('react-inlinesvg', () => ({ __esModule: true, default: () => null }));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: ({ children }: { children: React.ReactNode }) => children
}));

const CUSTOM = 'Custom payment code';
const CALLER = 'Contract acts as your account';
const UNVERIFIED = 'Contract call not verified';
const UPGRADABLE = 'Contract can be changed by its owner';

describe('getAccountAuthorityNotices', () => {
  it('returns nothing for no reasons', () => {
    expect(getAccountAuthorityNotices([])).toEqual([]);
  });

  it.each([
    [
      'customPayment',
      'warning',
      CUSTOM,
      'This transaction pays its fee with its own code. That code runs with full control of your account, including its funds and keys. Sign only if you trust this site.'
    ],
    [
      'callerEntryPoint',
      'warning',
      CALLER,
      'The contract entry point this transaction calls runs with full control of your account, including its funds and keys. Sign only if you trust this contract.'
    ],
    [
      'unverifiedEntryPoint',
      'warning',
      UNVERIFIED,
      'Casper Wallet couldn’t check whether this contract call runs with full control of your account. Sign only if you trust this contract.'
    ],
    [
      'upgradableTarget',
      'info',
      UPGRADABLE,
      'The owner of this contract can change what this call does. Sign only if you trust this site.'
    ]
  ] as const)('words %s', (reason, variant, title, body) => {
    expect(getAccountAuthorityNotices([reason])).toEqual([
      { reason, variant, title, body }
    ]);
  });

  it('keeps core’s order', () => {
    expect(
      getAccountAuthorityNotices(['customPayment', 'upgradableTarget']).map(
        n => n.title
      )
    ).toEqual([CUSTOM, UPGRADABLE]);
  });
});

describe('AccountAuthorityNotices', () => {
  const render = (reasons: Parameters<typeof getAccountAuthorityNotices>[0]) =>
    renderToStaticMarkup(
      <ThemeProvider theme={lightTheme}>
        <AccountAuthorityNotices reasons={reasons} />
      </ThemeProvider>
    );

  it('renders nothing for no reasons', () => {
    expect(render([])).toBe('');
  });

  it('renders one notice per reason', () => {
    const html = render([
      'customPayment',
      'callerEntryPoint',
      'unverifiedEntryPoint',
      'upgradableTarget'
    ]);

    expect(html).toContain(CUSTOM);
    expect(html).toContain(CALLER);
    expect(html).toContain(UNVERIFIED);
    expect(html).toContain(UPGRADABLE);
  });
});
