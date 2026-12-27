import type {
  IAccountInfo,
  IAssociatedKeyChange,
  ITxSignatureRequest,
  ITxSignatureRequestAccountAuthority,
  ITxSignatureRequestAssociatedKeysAction
} from 'casper-wallet-core';
import { getAccountHashFromPublicKey } from 'casper-wallet-core/src/utils/casperSdk/accountHash';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestAction } from './signature-request-action';

const mockAuctionHash = 'ab'.repeat(32);
let mockAccounts: { publicKey: string; name: string }[] = [];
let mockContacts: { publicKey: string; name: string }[] = [];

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
  selectVaultAccounts: () => mockAccounts
}));
jest.mock('@background/redux/contacts/selectors', () => ({
  selectAllContacts: () => mockContacts
}));
// The real modules need a DOM or an extension context.
jest.mock('@hooks/use-is-dark-mode', () => ({ useIsDarkMode: () => false }));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  ...jest.requireActual('@libs/ui/components/link/link'),
  ...jest.requireActual('@libs/ui/components/tile/tile'),
  ...jest.requireActual('@libs/ui/components/hash/hash'),
  SvgIcon: ({ src }: { src: string }) => <img src={src} alt="" />,
  Avatar: () => null,
  RemoteIcon: () => null,
  CopyToClipboard: () => null
}));
jest.mock('@libs/ui/components/portal-tooltip/portal-tooltip', () => ({
  PortalTooltip: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  )
}));
jest.mock('@popup/pages/deploy-details/components/common', () => ({
  SimpleContainer: ({
    title,
    children
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}));
jest.mock('./unknown-contract-action-rows', () => ({
  UnknownContractActionRows: () => <div>generic card</div>
}));
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/auction-action-rows',
  () => ({})
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/cep18-action-rows',
  () => ({})
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/cspr-market-action-rows',
  () => ({})
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/native-transfer-action-rows',
  () => ({})
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/nft-actions-rows',
  () => ({})
);

const WARNING =
  'This request changes which keys control your account. Sign it only if you started it yourself.';
const STATE_UNKNOWN_NOTE =
  'The current keys of this account could not be loaded. Keys the account has now may be missing from this list and may be removed, and listed keys may be new.';

const PUBLIC_KEY = `01${'11'.repeat(32)}`;
const OWN_HASH = getAccountHashFromPublicKey(PUBLIC_KEY);
const HASHES = ['aa', 'bb', 'cc', 'dd'].map(byte => byte.repeat(32));

const info = (name: string, csprName: string | null) =>
  ({ name, csprName }) as IAccountInfo;

const change = (
  accountHash: string,
  overrides: Partial<IAssociatedKeyChange> = {}
) =>
  ({
    accountHash,
    accountInfo: null,
    kind: 'added',
    weight: 1,
    currentWeight: null,
    ...overrides
  }) as IAssociatedKeyChange;

const render = ({
  keys = [change(HASHES[0])],
  isCurrentStateKnown = true,
  accountAuthority = [],
  isDecoded = true
}: {
  keys?: IAssociatedKeyChange[];
  isCurrentStateKnown?: boolean;
  accountAuthority?: ITxSignatureRequestAccountAuthority[];
  isDecoded?: boolean;
} = {}) => {
  const action = {
    type: 'ASSOCIATED_KEYS',
    contractName: 'Associated Key Manager',
    contractPackageHash: 'ff'.repeat(32),
    contractHash: null,
    contractLink: null,
    entryPoint: 'set_associated_keys',
    args: {},
    keysUpdate: isDecoded
      ? {
          keys,
          deploymentThreshold: { value: 2, currentValue: 1 },
          keyManagementThreshold: { value: 4, currentValue: 3 },
          isCurrentStateKnown
        }
      : null
  } as ITxSignatureRequestAssociatedKeysAction;

  return renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <SignatureRequestAction
        signatureRequest={
          { action, accountAuthority } as unknown as ITxSignatureRequest
        }
      />
    </ThemeProvider>
  );
};

const classOf = (html: string, text: string) =>
  html.match(new RegExp(`class="([^"]*)">${text}<`))?.[1];

const wrapperClassOf = (html: string, text: string) =>
  html.match(new RegExp(`<div class="([^"]*)"><span[^>]*>${text}<`))?.[1];

beforeEach(() => {
  mockAccounts = [];
  mockContacts = [];
});

describe('AssociatedKeysActionRows', () => {
  it('lists keys in order with weights and labels', () => {
    const html = render({
      keys: [
        change(HASHES[0], { kind: 'added', weight: 5 }),
        change(HASHES[1], { kind: 'updated', weight: 7, currentWeight: 6 }),
        change(HASHES[2], { kind: 'unchanged', weight: 8, currentWeight: 8 }),
        change(HASHES[3], { kind: 'omitted', weight: null, currentWeight: 9 })
      ]
    });
    const positions = [
      HASHES[0],
      '>5<',
      'New key',
      HASHES[1],
      '6 → 7',
      'Weight changed',
      HASHES[2],
      '>8<',
      'No change',
      HASHES[3],
      '>9<',
      'May be removed'
    ].map(text => html.indexOf(text));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('puts each threshold under its own label', () => {
    expect(render()).toMatch(
      /Deployment threshold<.*1 → 2<.*Key management threshold<.*3 → 4</
    );
  });

  it('warns in warning style that keys may be missing when state is unknown', () => {
    const html = render({ isCurrentStateKnown: false });

    expect(wrapperClassOf(html, STATE_UNKNOWN_NOTE)).toBeDefined();
    expect(wrapperClassOf(html, STATE_UNKNOWN_NOTE)).toBe(
      wrapperClassOf(html, WARNING)
    );
  });

  it('has no state note when state is known', () => {
    expect(render()).not.toContain('could not be loaded');
  });

  it.each([[[]], [['customPayment']], [['unverifiedEntryPoint']]] as const)(
    'warns about the key change with authority %j',
    accountAuthority => {
      for (const isDecoded of [true, false]) {
        expect(
          render({ accountAuthority: [...accountAuthority], isDecoded })
        ).toContain(WARNING);
      }
    }
  );

  it('shows a key equal to a known contract hash as a full hash', () => {
    const html = render({ keys: [change(mockAuctionHash)] });

    expect(html).toContain(`>${mockAuctionHash}<`);
    expect(html).not.toContain('Auction Pool');
    expect(html).not.toContain('auction');
  });

  it('shows every key hash in full', () => {
    expect(render()).toContain(`>${HASHES[0]}<`);
  });

  it('captions the owner name and the CSPR.name separately', () => {
    const html = render({
      keys: [change(HASHES[0], { accountInfo: info('Mallory', 'alice.cspr') })]
    });

    expect(html).toMatch(/>Owner name<.*>Mallory<.*>CSPR.name<.*>alice.cspr</);
    expect(html).not.toContain(' · ');
  });

  it('styles the change label unlike owner text', () => {
    const html = render({
      keys: [change(HASHES[0], { accountInfo: info('Mallory', null) })]
    });

    expect(classOf(html, 'New key')).toBeDefined();
    expect(classOf(html, 'New key')).not.toBe(classOf(html, 'Mallory'));
  });

  it("names the user's own account by its account hash", () => {
    mockAccounts = [{ publicKey: PUBLIC_KEY, name: 'Main' }];

    expect(render({ keys: [change(OWN_HASH)] })).toMatch(
      />Your account<.*>Main</
    );
  });

  it.each([
    ['public key', PUBLIC_KEY],
    ['account hash', OWN_HASH]
  ])('names a contact saved by %s', (_, saved) => {
    mockContacts = [{ publicKey: saved, name: 'Bob' }];

    expect(render({ keys: [change(OWN_HASH)] })).toMatch(/>Contact<.*>Bob</);
  });
});
