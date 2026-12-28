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
});
