import type {
  ITxSignatureRequestArg,
  ITxSignatureRequestUnknownContractAction,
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
  SvgIcon: () => null,
  CopyToClipboard: ({
    renderContent
  }: {
    renderContent: (props: { isClicked: boolean }) => React.ReactNode;
  }) => <>{renderContent({ isClicked: false })}</>
}));
jest.mock('@libs/ui/components/account-info-icon/account-info-icon', () => ({
  AccountInfoIcon: () => null
}));
jest.mock('@libs/ui/components/portal-tooltip/portal-tooltip', () => ({
  PortalTooltip: ({ children }: { children: React.ReactNode }) => (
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

  it.each(['singleInner', 'resultOk', 'resultErr'])(
    'does not indent again for a %s value',
    type => {
      const inner = Array.from({ length: 40 }).reduce<unknown>(
        value => ({ type, value: [value] }),
        { type: 'string', value: 'deep-text' }
      );
      const markup = render(
        <SignatureRequestArgs
          args={
            {
              memo: { type: 'list', value: [inner] }
            } as unknown as Record<string, ITxSignatureRequestArg>
          }
        />
      );

      expect(markup).toContain('deep-text');
      expect(markup.match(/margin-left:16px/g)).toHaveLength(1);
    }
  );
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

  it('says a WASM card without a limit can spend any amount', () => {
    const markup = render(
      <UnknownContractActionRows
        title="WASM"
        action={{ ...wasmAction, spendingLimit: null }}
      />
    );

    const label = markup.indexOf('Can spend up to');
    const limit = markup.indexOf('No limit (custom payment)');

    expect(label).toBeGreaterThan(-1);
    expect(limit).toBeGreaterThan(label);
    expect(markup.indexOf('max-height:116px')).toBeGreaterThan(limit);
  });

  it('has no spending limit row on a WASM proxy card', () => {
    const proxyAction = {
      type: 'WASM_PROXY',
      args: {},
      contractName: '',
      contractPackageHash: 'cd'.repeat(32),
      contractHash: null,
      contractLink: null,
      proxyArgs: {},
      attachedValue: null
    } as unknown as ITxSignatureRequestWasmProxyAction;

    const markup = render(
      <UnknownContractActionRows title="Proxy" action={proxyAction} />
    );

    expect(markup).toContain('WASM transaction');
    expect(markup).not.toContain('Can spend up to');
  });
});

describe('UnknownContractActionRows burn and named key', () => {
  const unknownAction = (
    overrides: Partial<ITxSignatureRequestUnknownContractAction>
  ) =>
    ({
      type: 'UNKNOWN',
      args: {},
      contractName: '',
      contractPackageHash: null,
      contractHash: null,
      contractLink: null,
      iconUrl: null,
      namedKey: null,
      burn: null,
      ...overrides
    }) as unknown as ITxSignatureRequestUnknownContractAction;

  const renderCard = (
    overrides: Partial<ITxSignatureRequestUnknownContractAction>
  ) =>
    render(
      <UnknownContractActionRows
        title="Burn"
        action={unknownAction(overrides)}
      />
    );

  const burn = {
    amount: '5000000000',
    decimalAmount: '5',
    formattedDecimalAmount: '5',
    fiatAmount: '$0.10',
    decimals: 9,
    symbol: 'CSPR',
    sourcePurse: null
  };

  it('shows the amount and the main purse above the collapsible area', () => {
    const markup = renderCard({ nativeEntryPoint: 'Burn', burn });

    const label = markup.indexOf('Burns');
    const amount = markup.indexOf('5 CSPR ($0.10)');
    const source = markup.indexOf('from your main purse');
    const collapsible = markup.indexOf('max-height:116px');

    expect(label).toBeGreaterThan(-1);
    expect(amount).toBeGreaterThan(label);
    expect(source).toBeGreaterThan(amount);
    expect(collapsible).toBeGreaterThan(source);
    expect(markup).not.toContain('could not be summarized');
  });

  it('shows another source purse in full above the collapsible area', () => {
    const sourcePurse = `uref-${'ab'.repeat(32)}-007`;

    const markup = renderCard({
      nativeEntryPoint: 'Burn',
      burn: { ...burn, sourcePurse }
    });

    const purse = markup.indexOf(sourcePurse);

    expect(purse).toBeGreaterThan(-1);
    expect(markup.indexOf('max-height:116px')).toBeGreaterThan(purse);
    expect(markup).not.toContain('from your main purse');
    expect(markup).not.toContain('could not be summarized');
  });

  it('has no burn rows without a burn', () => {
    const markup = renderCard({});

    expect(markup).not.toContain('Burns');
    expect(markup).not.toContain('from your main purse');
  });

  it('never collapses a native Burn whose amount it cannot summarize', () => {
    const markup = renderCard({
      nativeEntryPoint: 'Burn',
      args: { amount: { type: 'number', value: '5000000000' } }
    } as unknown as Partial<ITxSignatureRequestUnknownContractAction>);

    const warning = markup.indexOf('This transaction burns CSPR');

    expect(warning).toBeGreaterThan(-1);
    expect(markup.indexOf('5,000,000,000')).toBeGreaterThan(warning);
    expect(markup).not.toContain('max-height:116px');
  });

  describe('native Burn whose amount it cannot summarize', () => {
    const source = `uref-${'ab'.repeat(32)}-007`;

    const markup = () =>
      renderCard({
        nativeEntryPoint: 'Burn',
        args: {
          memo: { type: 'string', value: 'dapp-text' },
          source: { type: 'uref', value: source },
          amount: { type: 'number', value: '5000000000000' }
        }
      } as unknown as Partial<ITxSignatureRequestUnknownContractAction>);

    it('says the amount is in motes', () => {
      expect(markup()).toContain(
        'amount is in motes (1 CSPR = 1,000,000,000 motes)'
      );
    });

    it('lists the amount and the source before the other arguments', () => {
      const amount = markup().indexOf('5,000,000,000,000');
      const purse = markup().indexOf('>source<');

      expect(amount).toBeGreaterThan(-1);
      expect(purse).toBeGreaterThan(amount);
      expect(markup().indexOf('dapp-text')).toBeGreaterThan(purse);
    });

    it('shows the source purse in full', () => {
      expect(markup()).toContain(source);
    });
  });

  it('names the targeted named key', () => {
    const markup = renderCard({ namedKey: 'my_vault' });

    expect(markup).toContain('Named key');
    expect(markup).toContain('my_vault');
  });

  it('has no named key row without one', () => {
    expect(renderCard({})).not.toContain('Named key');
  });

  it('breaks a long named key instead of widening the card', () => {
    const namedKey = 'k'.repeat(81);

    expect(renderCard({ namedKey })).toMatch(
      new RegExp(
        `<div[^>]*style="flex-wrap:wrap"[^>]*><span[^>]*>Named key</span><div[^>]*style="min-width:0"[^>]*><div[^>]*><span[^>]*style="overflow-wrap:anywhere"[^>]*>${namedKey}</span>`
      )
    );
  });

  it.each([
    ['title', 'Verified by Casper Wallet. '.repeat(26)],
    ['named key', 'k'.repeat(700)]
  ])('limits the height of a long %s', (part, text) => {
    const markup = render(
      <UnknownContractActionRows
        title={part === 'title' ? text : 'deposit'}
        action={unknownAction({
          namedKey: part === 'named key' ? text : 'my_vault'
        })}
      />
    );

    expect(markup).toMatch(
      new RegExp(
        `<div[^>]*style="[^"]*overflow:hidden;[^"]*-webkit-line-clamp:3[^"]*"[^>]*><span[^>]*overflow-wrap:anywhere[^>]*>${text.trim()}`
      )
    );
  });

  it.each([
    ['unbroken', 'e'.repeat(166)],
    ['spaced', 'entry point '.repeat(14)]
  ])(
    'keeps a long %s title and the contract rows out of the collapsing area',
    (_, title) => {
      const markup = render(
        <UnknownContractActionRows
          title={title}
          action={unknownAction({
            contractHash: 'cd'.repeat(32),
            namedKey: 'my_vault',
            args: { memo: { type: 'string', value: 'dapp-text' } }
          } as unknown as Partial<ITxSignatureRequestUnknownContractAction>)}
        />
      );
      const collapsible = markup.indexOf('max-height:116px');

      expect(collapsible).toBeGreaterThan(-1);

      for (const text of [title, '>with<', 'Named key', 'my_vault']) {
        expect(markup.indexOf(text)).toBeGreaterThan(-1);
        expect(markup.indexOf(text)).toBeLessThan(collapsible);
      }

      expect(markup.indexOf('dapp-text')).toBeGreaterThan(collapsible);
    }
  );

  it('shows the invisible characters of the named key', () => {
    const markup = renderCard({ namedKey: 'my_vault\u200B' });

    expect(markup).toContain('>my_vault\\u200B</span>');
    expect(markup).not.toContain('\u200B');
  });

  it('shows the invisible characters of the contract name', () => {
    const markup = renderCard({
      contractName: 'named key: my_vault\u200B',
      contractHash: 'cd'.repeat(32)
    });

    expect(markup).toContain('>named key: my_vault\\u200B</span>');
    expect(markup).not.toContain('\u200B');
  });
});

describe('UnknownContractActionRows WASM proxy', () => {
  const stringArg = (value: string) => ({ type: 'string', value });

  const renderCard = (overrides: Partial<ITxSignatureRequestWasmProxyAction>) =>
    render(
      <UnknownContractActionRows
        title="Proxy"
        action={
          {
            type: 'WASM_PROXY',
            args: { amount: stringArg('target-value') },
            proxyArgs: {},
            contractName: '',
            contractPackageHash: 'cd'.repeat(32),
            contractHash: null,
            contractLink: null,
            attachedValue: null,
            formattedAttachedValue: null,
            attachedValueFiat: null,
            ...overrides
          } as unknown as ITxSignatureRequestWasmProxyAction
        }
      />
    );

  it('shows the attached CSPR above the collapsible area', () => {
    const markup = renderCard({
      attachedValue: '3000000000',
      formattedAttachedValue: '3',
      attachedValueFiat: '$0.06'
    });

    const label = markup.indexOf('Attaches');
    const amount = markup.indexOf('3 CSPR ($0.06)');
    const collapsible = markup.indexOf('max-height:116px');

    expect(label).toBeGreaterThan(-1);
    expect(amount).toBeGreaterThan(label);
    expect(collapsible).toBeGreaterThan(amount);
  });

  it('has no attached CSPR row without an attached value', () => {
    expect(renderCard({})).not.toContain('Attaches');
  });

  it('lists the proxy arguments under a caption after the target arguments', () => {
    const markup = renderCard({
      proxyArgs: { refund: stringArg('proxy-value') }
    } as unknown as Partial<ITxSignatureRequestWasmProxyAction>);

    const target = markup.indexOf('target-value');
    const caption = markup.indexOf('Arguments to the proxy');
    const refund = markup.indexOf('refund');

    expect(target).toBeGreaterThan(-1);
    expect(caption).toBeGreaterThan(target);
    expect(refund).toBeGreaterThan(caption);
    expect(markup).toContain('proxy-value');
  });

  it('has no proxy caption without proxy arguments', () => {
    expect(renderCard({})).not.toContain('Arguments to the proxy');
  });
});
