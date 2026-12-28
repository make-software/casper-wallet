import {
  type ITxSignatureRequestCep18Action,
  type ITxSignatureRequestNFTAction,
  formatAddress
} from 'casper-wallet-core';
import { getAccountHashFromPublicKey } from 'casper-wallet-core/src/utils/casperSdk/accountHash';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import {
  Cep18SignatureActionRows,
  PartyRow
} from './cep18-signature-action-rows';
import { getNftOwnerParty } from './signature-party';

const PUBLIC_KEY = `01${'11'.repeat(32)}`;
const SAVED_HASH = getAccountHashFromPublicKey(PUBLIC_KEY);

const mockAuctionHash = 'ab'.repeat(32);
let mockSavedKeys: { publicKey: string; name: string }[] = [];

jest.mock('react-i18next', () => ({
  Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTranslation: () => ({ t: (key: string) => key })
}));
jest.mock('react-redux', () => ({
  useSelector: (selector: () => unknown) => selector()
}));
jest.mock('@background/redux/settings/selectors', () => ({
  selectApiConfigBasedOnActiveNetwork: () => ({
    casperLiveUrl: 'https://cspr.live',
    auctionPoolContractHash: mockAuctionHash
  })
}));
jest.mock('@background/redux/vault/selectors', () => ({
  selectVaultAccounts: () => mockSavedKeys
}));
jest.mock('@background/redux/contacts/selectors', () => ({
  selectAllContacts: () => mockSavedKeys
}));
// The real modules need a DOM or an extension context.
jest.mock('@hooks/use-is-dark-mode', () => ({ useIsDarkMode: () => false }));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  ...jest.requireActual('@libs/ui/components/link/link'),
  ...jest.requireActual('@libs/ui/components/hash/hash'),
  SvgIcon: ({ src }: { src: string }) => <img src={src} alt="" />,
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
jest.mock('@popup/pages/deploy-details/components/common', () => ({
  AmountRow: ({
    label,
    amount,
    symbol,
    wrapAmount
  }: {
    label: string;
    amount: string;
    symbol: string;
    wrapAmount?: boolean;
  }) => (
    <p data-wraps={Boolean(wrapAmount)}>{`${label} ${amount} ${symbol}`}</p>
  ),
  ContractInfoRow: ({ contractName }: { contractName: string }) => (
    <p>{contractName}</p>
  ),
  SimpleContainer: ({
    title,
    wrapTitle,
    children
  }: {
    title: string;
    wrapTitle?: boolean;
    children: React.ReactNode;
  }) => (
    <section>
      <h2 data-wraps={Boolean(wrapTitle)}>{title}</h2>
      {children}
    </section>
  )
}));

const A = 'aa'.repeat(32);
const B = 'bb'.repeat(32);

const render = (overrides: Partial<ITxSignatureRequestCep18Action> = {}) => {
  const action: ITxSignatureRequestCep18Action = {
    type: 'CEP18',
    entryPoint: 'transfer_from',
    recipientKey: A,
    recipientKeyType: 'accountHash',
    recipientAccountInfo: null,
    ownerKey: B,
    ownerKeyType: 'accountHash',
    ownerAccountInfo: null,
    decimals: 9,
    symbol: 'TKN',
    isAmountUnknown: false,
    amount: '5000000000',
    decimalAmount: '5',
    formattedDecimalAmount: '5',
    fiatAmount: '',
    contractName: 'Token',
    contractPackageHash: 'ff'.repeat(32),
    contractHash: null,
    contractLink: null,
    iconUrl: null,
    args: {},
    ...overrides
  };

  return renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <Cep18SignatureActionRows title="Transfer from" action={action} />
    </ThemeProvider>
  );
};

describe('Cep18SignatureActionRows', () => {
  it('asks for a long title to be broken', () => {
    expect(render()).toContain('<h2 data-wraps="true">Transfer from</h2>');
  });

  it('shows the amount, the recipient and the owner with their keys in full', () => {
    const html = render();
    const positions = [
      '>of 5 TKN<',
      '>Token<',
      '>to<',
      `>${A}<`,
      '>from<',
      `>${B}<`
    ].map(text => html.indexOf(text));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('shows a recipient equal to a known contract hash as a full hash', () => {
    const html = render({ recipientKey: mockAuctionHash });

    expect(html).toContain(`>${mockAuctionHash}<`);
    expect(html).not.toContain('Auction Pool');
  });

  it('asks for the amount to wrap in full', () => {
    expect(render()).toContain('<p data-wraps="true">of 5 TKN</p>');
  });

  it('never prints an unreadable amount', () => {
    const html = render({
      isAmountUnknown: true,
      amount: 'N/A',
      decimalAmount: 'N/A',
      formattedDecimalAmount: 'N/A'
    });

    expect(html).not.toContain('N/A');
  });

  it('names a contract without a name by its hash', () => {
    const html = render({ contractName: '' });

    expect(html).toContain(`>${formatAddress('ff'.repeat(32))}<`);
  });

  it('lists other arguments under their caption', () => {
    expect(
      render({ args: { memo: { type: 'string', value: 'hello' } } })
    ).toMatch(/>Other arguments<.*>memo<.*>hello</);
  });

  it('has no other arguments caption without arguments', () => {
    expect(render()).not.toContain('Other arguments');
  });
});

describe('a party whose bytes match a saved account and contact', () => {
  beforeEach(() => {
    mockSavedKeys = [{ publicKey: PUBLIC_KEY, name: 'Main' }];
  });
  afterEach(() => {
    mockSavedKeys = [];
  });

  const expectContract = (html: string) => {
    expect(html).toContain('>Contract<');
    expect(html).not.toContain('Your account');
    expect(html).not.toContain('>Contact<');
  };

  it('is named when it is an account key', () => {
    expect(render({ recipientKey: SAVED_HASH })).toMatch(
      />Your account<.*>Contact</
    );
  });

  it('is a contract as the recipient', () => {
    expectContract(
      render({ recipientKey: SAVED_HASH, recipientKeyType: 'contractHash' })
    );
  });

  it('is a contract as the owner', () => {
    expectContract(
      render({ ownerKey: SAVED_HASH, ownerKeyType: 'contractHash' })
    );
  });

  it('is a contract as the owner of an NFT', () => {
    const party = getNftOwnerParty({
      ownerKey: SAVED_HASH,
      ownerKeyType: 'contractHash',
      ownerAccountInfo: null
    } as ITxSignatureRequestNFTAction);

    expectContract(
      renderToStaticMarkup(
        <ThemeProvider theme={lightTheme}>
          <PartyRow party={party!} />
        </ThemeProvider>
      )
    );
  });
});
