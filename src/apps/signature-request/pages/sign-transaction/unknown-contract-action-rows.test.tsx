import type {
  ITxSignatureRequestWasmAction,
  ITxSignatureRequestWasmProxyAction
} from 'casper-wallet-core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestArgs } from './signature-request-args';
import { UnknownContractActionRows } from './unknown-contract-action-rows';

jest.mock('react-i18next', () => ({
  Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTranslation: () => ({ t: (key: string) => key })
}));
// The real modules need a DOM or an extension context.
jest.mock('@hooks/use-is-dark-mode', () => ({ useIsDarkMode: () => false }));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  ...jest.requireActual('@libs/ui/components/hash/hash'),
  SvgIcon: () => null
}));
jest.mock('@libs/ui/components/account-info-icon/account-info-icon', () => ({
  AccountInfoIcon: () => null
}));
jest.mock('@libs/ui/components/portal-tooltip/portal-tooltip', () => ({
  PortalTooltip: () => null
}));
jest.mock('@popup/pages/deploy-details/components/common', () => ({
  SimpleContainer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  )
}));
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));

const render = (element: React.ReactElement) =>
  renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>{element}</ThemeProvider>
  );

describe('SignatureRequestArgs', () => {
  it('renders nothing without arguments', () => {
    expect(render(<SignatureRequestArgs args={{}} />)).toBe('');
  });
});

describe('UnknownContractActionRows spending limit', () => {
  const wasmAction = {
    type: 'WASM',
    args: {},
    washHash: 'ab'.repeat(32),
    spendingLimit: {
      amount: '10000000000',
      decimalAmount: '10',
      formattedDecimalAmount: '10',
      fiatAmount: '$0.20',
      decimals: 9,
      symbol: 'CSPR'
    }
  } as unknown as ITxSignatureRequestWasmAction;

  it('shows the limit above the collapsible area of a WASM card', () => {
    const markup = render(
      <UnknownContractActionRows title="WASM" action={wasmAction} />
    );

    const limit = markup.indexOf('Can spend up to');
    const collapsible = markup.indexOf('max-height:116px');

    expect(limit).toBeGreaterThan(-1);
    expect(collapsible).toBeGreaterThan(limit);
    expect(markup).toContain('10 CSPR ($0.20)');
  });

  it('has no spending limit row on a WASM proxy card', () => {
    const proxyAction = {
      type: 'WASM_PROXY',
      args: {},
      contractName: '',
      contractPackageHash: 'cd'.repeat(32),
      contractHash: null,
      contractLink: null
    } as unknown as ITxSignatureRequestWasmProxyAction;

    const markup = render(
      <UnknownContractActionRows title="Proxy" action={proxyAction} />
    );

    expect(markup).toContain('WASM transaction');
    expect(markup).not.toContain('Can spend up to');
  });
});
