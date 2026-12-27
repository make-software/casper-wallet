import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ServerStyleSheet, ThemeProvider } from 'styled-components';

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
const CUSTOM_BODY =
  'This transaction pays its fee with its own code. That code runs with full control of your account, including its funds and keys. Sign only if you trust this site.';
const CALLER_BODY =
  'The contract entry point this transaction calls runs with full control of your account, including its funds and keys. Sign only if you trust this contract.';
const UNVERIFIED_BODY =
  'Casper Wallet couldn’t check whether this contract call runs with full control of your account. Sign only if you trust this contract.';
const UPGRADABLE_BODY =
  'The owner of this contract can change what this call does. Sign only if you trust this site.';

describe('getAccountAuthorityNotices', () => {
  it('returns nothing for no reasons', () => {
    expect(getAccountAuthorityNotices([])).toEqual([]);
  });

  it.each([
    ['customPayment', 'warning', CUSTOM, CUSTOM_BODY],
    ['callerEntryPoint', 'warning', CALLER, CALLER_BODY],
    ['unverifiedEntryPoint', 'warning', UNVERIFIED, UNVERIFIED_BODY],
    ['upgradableTarget', 'info', UPGRADABLE, UPGRADABLE_BODY]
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

  it('renders each title with its body, in the given order', () => {
    const html = render([
      'upgradableTarget',
      'unverifiedEntryPoint',
      'callerEntryPoint',
      'customPayment'
    ]);

    const positions = [
      UPGRADABLE,
      UPGRADABLE_BODY,
      UNVERIFIED,
      UNVERIFIED_BODY,
      CALLER,
      CALLER_BODY,
      CUSTOM,
      CUSTOM_BODY
    ].map(text => html.indexOf(text));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  const renderCss = (
    reasons: Parameters<typeof getAccountAuthorityNotices>[0]
  ) => {
    const sheet = new ServerStyleSheet();

    renderToStaticMarkup(
      sheet.collectStyles(
        <ThemeProvider theme={lightTheme}>
          <AccountAuthorityNotices reasons={reasons} />
        </ThemeProvider>
      )
    );

    const css = sheet.getStyleTags();
    sheet.seal();

    return css;
  };

  it.each([
    ['customPayment', 'backgroundWarning', 'backgroundSecondary'],
    ['callerEntryPoint', 'backgroundWarning', 'backgroundSecondary'],
    ['unverifiedEntryPoint', 'backgroundWarning', 'backgroundSecondary'],
    ['upgradableTarget', 'backgroundSecondary', 'backgroundWarning']
  ] as const)('tints %s with %s', (reason, tint, otherTint) => {
    const css = renderCss([reason]);

    expect(css).toContain(`background-color:${lightTheme.color[tint]}`);
    expect(css).not.toContain(
      `background-color:${lightTheme.color[otherTint]}`
    );
  });
});
