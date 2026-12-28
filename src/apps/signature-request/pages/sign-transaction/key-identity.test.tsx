import type { AccountKeyType } from 'casper-wallet-core';
import { getAccountHashFromPublicKey } from 'casper-wallet-core/src/utils/casperSdk/accountHash';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { KeyIdentity } from './key-identity';

const PUBLIC_KEY = `01${'11'.repeat(32)}`;
const OWN_HASH = getAccountHashFromPublicKey(PUBLIC_KEY);

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));
jest.mock('react-redux', () => ({
  useSelector: (selector: () => unknown) => selector()
}));
jest.mock('@background/redux/settings/selectors', () => ({
  selectApiConfigBasedOnActiveNetwork: () => ({
    casperLiveUrl: 'https://cspr.live'
  })
}));
jest.mock('@background/redux/vault/selectors', () => ({
  selectVaultAccounts: () => [{ publicKey: PUBLIC_KEY, name: 'Main' }]
}));
jest.mock('@background/redux/contacts/selectors', () => ({
  selectAllContacts: () => [{ publicKey: PUBLIC_KEY, name: 'Bob' }]
}));
// The real modules need a DOM or an extension context.
jest.mock('@hooks/use-is-dark-mode', () => ({ useIsDarkMode: () => false }));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  ...jest.requireActual('@libs/ui/components/link/link'),
  ...jest.requireActual('@libs/ui/components/hash/hash'),
  Avatar: () => null,
  RemoteIcon: () => null,
  CopyToClipboard: ({
    renderContent
  }: {
    renderContent: (props: { isClicked: boolean }) => React.ReactNode;
  }) => <>{renderContent({ isClicked: false })}</>
}));
jest.mock('@libs/ui/components/portal-tooltip/portal-tooltip', () => ({
  PortalTooltip: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  )
}));

const render = (keyType?: AccountKeyType, link?: string) =>
  renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <KeyIdentity accountKey={OWN_HASH} keyType={keyType} link={link} />
    </ThemeProvider>
  );

describe('KeyIdentity', () => {
  it('draws a contract key with the bytes of a saved account as a contract', () => {
    const html = render('contractHash');

    expect(html).toContain(`>${OWN_HASH}<`);
    expect(html).toContain('>Contract<');
    expect(html).not.toContain('Your account');
    expect(html).not.toContain('Contact');
    expect(html).not.toContain('href=');
  });

  it('keeps a link the caller passes for a contract key', () => {
    expect(render('contractHash', 'https://cspr.live/contract/1')).toContain(
      'href="https://cspr.live/contract/1"'
    );
  });

  it.each(['accountHash', undefined] as const)(
    'names the saved account for key type %s',
    keyType => {
      const html = render(keyType);

      expect(html).toMatch(/>Your account<.*>Main<.*>Contact<.*>Bob</);
      expect(html).toContain('href="https://cspr.live/');
      expect(html).not.toContain('>Contract<');
    }
  );
});
