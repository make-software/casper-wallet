import type {
  IAccountInfo,
  IAssociatedKeyChange,
  ITxSignatureRequest,
  ITxSignatureRequestAccountAuthority,
  ITxSignatureRequestArg,
  ITxSignatureRequestAssociatedKeysAction
} from 'casper-wallet-core';
import { getAccountHashFromPublicKey } from 'casper-wallet-core/src/utils/casperSdk/accountHash';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ServerStyleSheet, ThemeProvider } from 'styled-components';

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
  'The current keys of this account could not be loaded. Keys the account has now may be missing from this list and may be removed, and listed keys may be new. Weights and thresholds may also differ from the current ones.';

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

let sheet: ServerStyleSheet;

const render = ({
  keys = [change(HASHES[0])],
  isCurrentStateKnown = true,
  accountAuthority = [],
  isDecoded = true,
  args = {},
  type = 'ASSOCIATED_KEYS'
}: {
  keys?: IAssociatedKeyChange[];
  isCurrentStateKnown?: boolean;
  accountAuthority?: ITxSignatureRequestAccountAuthority[];
  isDecoded?: boolean;
  args?: Record<string, ITxSignatureRequestArg>;
  type?: 'ASSOCIATED_KEYS' | 'UNKNOWN';
} = {}) => {
  const action = {
    type,
    contractName: 'Associated Key Manager',
    contractPackageHash: 'ff'.repeat(32),
    contractHash: null,
    contractLink: null,
    entryPoint: 'set_associated_keys',
    args,
    keysUpdate: isDecoded
      ? {
          keys,
          deploymentThreshold: { value: 2, currentValue: 1 },
          keyManagementThreshold: { value: 4, currentValue: 3 },
          isCurrentStateKnown
        }
      : null
  } as unknown as ITxSignatureRequestAssociatedKeysAction;

  sheet = new ServerStyleSheet();

  return renderToStaticMarkup(
    sheet.collectStyles(
      <ThemeProvider theme={lightTheme}>
        <SignatureRequestAction
          signatureRequest={
            { action, accountAuthority } as unknown as ITxSignatureRequest
          }
        />
      </ThemeProvider>
    )
  );
};

const classOf = (html: string, text: string) =>
  html.match(new RegExp(`class="([^"]*)">${text}<`))?.[1];

const wrapperClassOf = (html: string, text: string) =>
  html.match(new RegExp(`<div class="([^"]*)"><span[^>]*>${text}<`))?.[1];

/** Declarations the last render applied to any class in `classNames`. */
const cssOf = (classNames: string | undefined) => {
  const css = sheet.getStyleTags();

  return (classNames ?? '')
    .split(' ')
    .flatMap(name =>
      [...css.matchAll(new RegExp(`\\.${name}\\{([^}]*)\\}`, 'g'))].map(
        match => match[1]
      )
    )
    .join('');
};

const BADGE_BORDER = `border:1px solid ${lightTheme.color.borderPrimary}`;
const WARNING_TINT = `background-color:${lightTheme.color.backgroundWarning}`;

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

    for (const text of [WARNING, STATE_UNKNOWN_NOTE]) {
      expect(cssOf(wrapperClassOf(html, text))).toContain(WARNING_TINT);
    }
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

    expect(cssOf(classOf(html, 'New key'))).toContain(BADGE_BORDER);
    expect(cssOf(classOf(html, 'Mallory'))).not.toBe('');
    expect(cssOf(classOf(html, 'Mallory'))).not.toContain(BADGE_BORDER);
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

  it('captions only the key that belongs to the saved account or contact', () => {
    mockAccounts = [
      { publicKey: `01${'22'.repeat(32)}`, name: 'Unrelated account' },
      { publicKey: PUBLIC_KEY, name: 'Main' }
    ];
    mockContacts = [
      { publicKey: `01${'33'.repeat(32)}`, name: 'Unrelated contact' },
      { publicKey: PUBLIC_KEY, name: 'Bob' }
    ];

    const own = render({ keys: [change(OWN_HASH)] });
    const foreign = render({ keys: [change(HASHES[0])] });

    expect(own).toMatch(/>Your account<.*>Main<.*>Contact<.*>Bob</);
    expect(own).not.toContain('Unrelated');
    expect(foreign).not.toContain('Your account');
    expect(foreign).not.toContain('Contact');
  });
});

describe('AssociatedKeysActionRows for an undecoded request', () => {
  const UREF = `uref-${HASHES[2]}-007`;
  const COLLAPSED = 'max-height:116px';
  const BREAKS_LONG_WORDS =
    /<div style="[^"]*word-break:break-word[^"]*"><section>/;

  const accountArg = (value: string): ITxSignatureRequestArg => ({
    type: 'accountLink',
    value,
    accountInfo: info('Mallory', 'alice.cspr')
  });

  it.each([
    ['an account hash', { key: accountArg(HASHES[0]) }, HASHES[0]],
    ['a public key', { key: accountArg(PUBLIC_KEY) }, PUBLIC_KEY],
    [
      'a known contract hash in a list',
      { keys: { type: 'list', value: [accountArg(mockAuctionHash)] } },
      mockAuctionHash
    ],
    ['a 32-byte value', { key: { type: 'hash', value: HASHES[1] } }, HASHES[1]],
    [
      'a 33-byte value',
      { key: { type: 'hash', value: `00${HASHES[1]}` } },
      `00${HASHES[1]}`
    ],
    [
      'a 37-byte value',
      { key: { type: 'hash', value: `01000000${HASHES[1]}ff` } },
      `01000000${HASHES[1]}ff`
    ],
    ['a uref', { key: { type: 'uref', value: UREF } }, UREF],
    [
      'a byte-list of weights',
      { weights: { type: 'hash', value: '0103' } },
      '0103'
    ]
  ] as [string, Record<string, ITxSignatureRequestArg>, string][])(
    'shows %s in full',
    (_, args, hash) => {
      const html = render({ isDecoded: false, args });

      expect(html).toContain(`>${hash}<`);
      expect(html).not.toContain('Auction Pool');
    }
  );

  it('keeps the argument name and captions the owner names', () => {
    expect(
      render({ isDecoded: false, args: { new_key: accountArg(HASHES[0]) } })
    ).toMatch(/>new_key<.*>Owner name<.*>Mallory<.*>CSPR.name<.*>alice.cspr</);
  });

  it('shows the title, the contract and every argument in order', () => {
    const html = render({
      isDecoded: false,
      args: {
        weight: { type: 'number', value: '255' },
        note: { type: 'string', value: 'plain text' },
        new_key: accountArg(HASHES[0])
      }
    });
    const positions = [
      '<h2>set_associated_keys</h2>',
      `>${'ff'.repeat(32)}<`,
      '>Associated Key Manager<',
      '>weight<',
      '>255<',
      '>note<',
      '>plain text<',
      '>new_key<',
      `>${HASHES[0]}<`
    ].map(text => html.indexOf(text));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('is never collapsed', () => {
    expect(render({ isDecoded: false })).not.toContain(COLLAPSED);
  });

  it('breaks long names, map keys and titles instead of widening the card', () => {
    const args: Record<string, ITxSignatureRequestArg> = {
      ['n'.repeat(70)]: { type: 'number', value: '1' }
    };

    expect(render({ isDecoded: false, args })).toMatch(BREAKS_LONG_WORDS);
    expect(render({ type: 'UNKNOWN', args })).not.toMatch(BREAKS_LONG_WORDS);
  });

  it('puts a number under its name when both do not fit on a line', () => {
    const args: Record<string, ITxSignatureRequestArg> = {
      keys: {
        type: 'map',
        value: { [`account-hash-${HASHES[0]}`]: { type: 'number', value: '3' } }
      }
    };
    const wrappingRow = new RegExp(
      `<div[^>]*style="flex-wrap:wrap"[^>]*><span[^>]*>account-hash-${HASHES[0]}<.*>3<`
    );

    expect(render({ isDecoded: false, args })).toMatch(wrappingRow);
    expect(render({ type: 'UNKNOWN', args })).not.toMatch(wrappingRow);
  });

  it('stops indenting deeply nested values', () => {
    const args = {
      deep: Array.from({ length: 30 }).reduce<ITxSignatureRequestArg>(
        value => ({ type: 'list', value: [value] }),
        { type: 'hash', value: HASHES[0] }
      )
    };
    const indents = (html: string) => html.match(/margin-left:16px/g)?.length;

    expect(indents(render({ isDecoded: false, args }))).toBe(6);
    expect(indents(render({ type: 'UNKNOWN', args }))).toBe(30);
  });

  it('shows the arguments of the key change before any other', () => {
    const args: Record<string, ITxSignatureRequestArg> = {
      0: { type: 'hash', value: '00'.repeat(20000) },
      note: { type: 'string', value: 'plain text' },
      weight: { type: 'number', value: '9' },
      account: accountArg(HASHES[1]),
      key_management_threshold: { type: 'number', value: '2' },
      deployment_threshold: { type: 'number', value: '1' },
      weights: { type: 'hash', value: '0103' },
      keys: { type: 'list', value: [accountArg(HASHES[0])] }
    };
    const namesIn = (html: string) =>
      [...html.matchAll(/<span[^>]*>([^<]+)/g)]
        .map(match => match[1])
        .filter(text => text in args);

    expect(namesIn(render({ isDecoded: false, args }))).toEqual([
      'keys',
      'weights',
      'deployment_threshold',
      'key_management_threshold',
      'account',
      'weight',
      '0',
      'note'
    ]);
    expect(namesIn(render({ type: 'UNKNOWN', args }))).toEqual(
      Object.keys(args)
    );
  });

  it('leaves other contract calls as they were', () => {
    const html = render({
      type: 'UNKNOWN',
      args: {
        pool: accountArg(mockAuctionHash),
        key: { type: 'accountLink', value: HASHES[0] },
        bytes: { type: 'hash', value: HASHES[1] },
        purse: { type: 'uref', value: UREF }
      }
    });

    expect(html).toMatch(
      />fffff\.\.\.fffff<.*>pool<.*>Auction Pool<.*>key<.*>aaaaa\.\.\.aaaaa<.*>bytes<.*>bbbbb\.\.\.bbbbb<.*>purse<.*>uref-ccccc\.\.\.cccccc-007</
    );
    expect(html).toContain(COLLAPSED);
    expect(html).not.toContain(`>${HASHES[0]}<`);
    expect(html).not.toContain(`>${HASHES[1]}<`);
  });
});
