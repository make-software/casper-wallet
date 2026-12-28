import type { ITxSignatureRequestArg } from 'casper-wallet-core';
import i18n from 'i18next';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initReactI18next } from 'react-i18next';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestArgs } from './signature-request-args';

// The real modules need a DOM or an extension context.
jest.mock('@hooks/use-is-dark-mode', () => ({ useIsDarkMode: () => false }));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  Hash: () => null,
  HashVariant: { CaptionHash: 'captionHash' }
}));
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));
jest.mock('@libs/ui/components/maybe-link/maybe-link', () => ({
  MaybeLink: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));

// The real `Trans`, set up as in @libs/i18n/i18n: a mock would not rewrite text.
beforeAll(() =>
  i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    resources: { en: { translation: { Cancel: 'Cancel' } } },
    returnEmptyString: false,
    interpolation: { escapeValue: false },
    contextSeparator: false as any,
    keySeparator: false as any,
    nsSeparator: false as any
  })
);

const hostile = [
  'pay <1000 CSPR> now',
  '<!-- grants access -->ok',
  '$t(Cancel)'
];

const argTypes: [string, unknown][] = [
  ['number', '1'],
  ['accountLink', 'key'],
  ['uref', 'uref'],
  ['hash', 'hash'],
  ['string', 'value'],
  ['timestamp', '2026-01-01T00:00:00Z'],
  ['list', []],
  ['map', {}],
  ['tuple', []]
];

const arg = (type: string, value: unknown) =>
  ({ type, value }) as unknown as ITxSignatureRequestArg;

const textOf = (element: React.ReactElement) =>
  renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>{element}</ThemeProvider>
  );

const escaped = (text: string) => renderToStaticMarkup(<>{text}</>);

describe('SignatureRequestArgs dApp-supplied text', () => {
  it.each(hostile)('shows the string value %s as signed', text => {
    const markup = textOf(
      <SignatureRequestArgs args={{ memo: arg('string', text) }} />
    );

    expect(markup).toContain(`>${escaped(text)}</span>`);
  });

  it.each([
    ['number', '1'],
    ['accountLink', 'key'],
    ['uref', 'uref'],
    ['hash', 'hash'],
    ['string', 'value'],
    ['timestamp', '2026-01-01T00:00:00Z'],
    ['list', []],
    ['map', {}],
    ['tuple', []]
  ])('shows the name of a %s argument as signed', (type, value) => {
    hostile.forEach(name => {
      const markup = textOf(
        <SignatureRequestArgs args={{ [name]: arg(type, value) }} />
      );

      expect(markup).toContain(`>${escaped(name)}</span>`);
    });
  });

  it.each(hostile)('shows the name %s above a custom value', name => {
    const markup = textOf(
      <SignatureRequestArgs
        args={{ [name]: arg('string', 'value') }}
        renderCustomValue={() => <i />}
      />
    );

    expect(markup).toContain(`>${escaped(name)}</span>`);
  });

  const invisible: [string, string][] = [
    [
      'refund \u202Eelbadnufer-non\u202C',
      'refund \\u202Eelbadnufer-non\\u202C'
    ],
    ['amount\u200B', 'amount\\u200B'],
    ['amount\u00A0', 'amount\\u00A0']
  ];

  it.each(invisible)(
    'shows the invisible characters of the string value %j',
    (text, shown) => {
      const markup = textOf(
        <SignatureRequestArgs args={{ memo: arg('string', text) }} />
      );

      expect(markup).toContain(`>${shown}</span>`);
    }
  );

  it.each(argTypes)(
    'shows the invisible characters in the name of a %s argument',
    (type, value) => {
      invisible.forEach(([name, shown]) => {
        const markup = textOf(
          <SignatureRequestArgs args={{ [name]: arg(type, value) }} />
        );

        expect(markup).toContain(`>${shown}</span>`);
      });
    }
  );

  it.each(invisible)(
    'shows the invisible characters of the name %j above a custom value',
    (name, shown) => {
      const markup = textOf(
        <SignatureRequestArgs
          args={{ [name]: arg('string', 'value') }}
          renderCustomValue={() => <i />}
        />
      );

      expect(markup).toContain(`>${shown}</span>`);
    }
  );
});

describe('SignatureRequestArgs long names', () => {
  const longName = 'n'.repeat(70);
  const breakingName = new RegExp(
    `<span[^>]*style="[^"]*overflow-wrap:anywhere;min-width:0[^"]*"[^>]*>${longName}</span>`
  );

  it.each(argTypes)('breaks the long name of a %s argument', (type, value) => {
    const markup = textOf(
      <SignatureRequestArgs args={{ [longName]: arg(type, value) }} />
    );

    expect(markup).toMatch(breakingName);
  });

  it('breaks a long name above a custom value', () => {
    const markup = textOf(
      <SignatureRequestArgs
        args={{ [longName]: arg('string', 'value') }}
        renderCustomValue={() => <i />}
      />
    );

    expect(markup).toMatch(breakingName);
  });

  it.each([
    ['number', '1'],
    ['accountLink', 'key'],
    ['uref', 'uref'],
    ['hash', 'hash']
  ])('puts a %s value under a name that fills the line', (type, value) => {
    const markup = textOf(
      <SignatureRequestArgs args={{ [longName]: arg(type, value) }} />
    );

    expect(markup).toMatch(
      new RegExp(`<div[^>]*style="flex-wrap:wrap"[^>]*><span[^>]*>${longName}<`)
    );
  });
});

describe('SignatureRequestArgs nested values', () => {
  it('stops indenting below the sixth level', () => {
    const deep = Array.from({ length: 10 }).reduce<ITxSignatureRequestArg>(
      value => ({ type: 'list', value: [value] }),
      arg('number', '1')
    );

    const markup = textOf(<SignatureRequestArgs args={{ deep }} />);

    expect(markup.match(/margin-left:16px/g)).toHaveLength(6);
  });
});

describe('SignatureRequestArgs right-to-left names', () => {
  const name = 'עמלה';
  const isolated = 'style="[^"]*unicode-bidi:isolate[^"]*"';

  it.each(argTypes)('isolates the name of a %s argument', (type, value) => {
    const markup = textOf(
      <SignatureRequestArgs args={{ [name]: arg(type, value) }} />
    );

    expect(markup).toMatch(
      new RegExp(`<span[^>]*${isolated}[^>]*>${name}</span>`)
    );
  });

  it.each([
    ['string', '100 CSPR'],
    ['timestamp', '2026-01-01T00:00:00Z']
  ])('isolates a %s value from its name', (type, value) => {
    const markup = textOf(
      <SignatureRequestArgs args={{ [name]: arg(type, value) }} />
    );

    expect(markup).toMatch(
      new RegExp(`>${name}</span><span[^>]*${isolated}[^>]*>[^<]+</span>`)
    );
  });
});
