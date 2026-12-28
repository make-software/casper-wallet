import type {
  IAuctionReservation,
  ITxSignatureRequest,
  ITxSignatureRequestAuctionAction,
  ITxSignatureRequestCep18Action,
  ITxSignatureRequestNFTAction
} from 'casper-wallet-core';
import { getAccountHashFromPublicKey } from 'casper-wallet-core/src/utils/casperSdk/accountHash';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestAction } from './signature-request-action';

const PUBLIC_KEY = `01${'11'.repeat(32)}`;
const SAVED_HASH = getAccountHashFromPublicKey(PUBLIC_KEY);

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
    casperLiveUrl: 'https://cspr.live'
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
  ...jest.requireActual('@libs/ui/components/tile/tile'),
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
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));
jest.mock('@popup/pages/deploy-details/components/common', () => ({
  AmountRow: () => null,
  ContractInfoRow: () => null,
  SimpleContainer: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  )
}));
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/auction-action-rows',
  () => ({ AuctionActionRows: () => <p>Auction history card</p> })
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/cspr-market-action-rows',
  () => ({ CsprMarketActionRows: () => null })
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/native-transfer-action-rows',
  () => ({ NativeTransferActionRows: () => null })
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/nft-actions-rows',
  () => ({
    NftActionsRows: ({
      entryPoint,
      title,
      callerPublicKey
    }: {
      entryPoint: string;
      title: string;
      callerPublicKey: string;
    }) => (
      <>
        <h2>{title}</h2>
        <p>{`from ${callerPublicKey}`}</p>
        <p data-entry-point={entryPoint}>NFT history card</p>
      </>
    )
  })
);
jest.mock('@popup/pages/swap/components/swap-banner', () => ({
  SwapBanner: () => null
}));
jest.mock('./associated-keys-action-rows', () => ({
  AssociatedKeysActionRows: () => null
}));
jest.mock('./unknown-contract-action-rows', () => ({
  UnknownContractActionRows: () => null
}));

const B = 'bb'.repeat(32);

const SIGNING_KEY = `01${'22'.repeat(32)}`;

const render = (overrides: Partial<ITxSignatureRequestNFTAction> = {}) => {
  const action: ITxSignatureRequestNFTAction = {
    type: 'NFT',
    entryPoint: 'transfer_from',
    contractName: 'Collection',
    recipientKey: 'aa'.repeat(32),
    recipientKeyType: 'accountHash',
    recipientAccountInfo: null,
    ownerKey: B,
    ownerKeyType: 'accountHash',
    ownerAccountInfo: null,
    amountOfNFTs: 1,
    nftTokenIds: ['1'],
    nftTokenUrlsMap: {},
    collectionHash: 'ff'.repeat(32),
    iconUrl: null,
    contractPackageHash: 'ff'.repeat(32),
    contractHash: null,
    contractLink: null,
    collectionName: null,
    isTokenUnknown: false,
    args: {},
    ...overrides
  };

  return renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <SignatureRequestAction
        signatureRequest={
          { action, signingKey: SIGNING_KEY } as ITxSignatureRequest
        }
      />
    </ThemeProvider>
  );
};

describe('SignatureRequestAction NFT', () => {
  it('shows the owner with the key in full below the history card', () => {
    const html = render();
    const positions = ['>NFT history card<', '>owned by<', `>${B}<`].map(text =>
      html.indexOf(text)
    );

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it.each(['Transfer_From', 'APPROVE', 'Safe_Transfer_From'])(
    'gives %s the rows of its lower-case name under its own title',
    entryPoint => {
      const html = render({ entryPoint });

      expect(html).toContain(`data-entry-point="${entryPoint.toLowerCase()}"`);
      expect(html).toContain(`<h2>${entryPoint}</h2>`);
    }
  );

  it('has no owner row without an owner', () => {
    const html = render({ ownerKey: null, ownerKeyType: null });

    expect(html).not.toContain('owned by');
    expect(html).toContain(`>from ${SIGNING_KEY}<`);
  });

  it('names the owner as the sender when another account signs', () => {
    const html = render();

    expect(html).toContain(`>from ${B}<`);
    expect(html).not.toContain(SIGNING_KEY);
  });

  it('names the signing account once when it is the owner', () => {
    const html = render({ ownerKey: getAccountHashFromPublicKey(SIGNING_KEY) });

    expect(html).toContain(`>from ${SIGNING_KEY}<`);
    expect(html).not.toContain('owned by');
  });

  it('keeps the owner row of a burn, which has no sender row', () => {
    expect(
      render({
        entryPoint: 'burn',
        ownerKey: getAccountHashFromPublicKey(SIGNING_KEY)
      })
    ).toContain('owned by');
  });

  describe('with an owner whose bytes match a saved account and contact', () => {
    beforeEach(() => {
      mockSavedKeys = [{ publicKey: PUBLIC_KEY, name: 'Main' }];
    });
    afterEach(() => {
      mockSavedKeys = [];
    });

    it('names an account key', () => {
      expect(render({ ownerKey: SAVED_HASH })).toMatch(
        />owned by<.*>Your account<.*>Contact</
      );
    });

    it('never names a contract key', () => {
      const html = render({
        ownerKey: SAVED_HASH,
        ownerKeyType: 'contractHash'
      });

      expect(html).toMatch(/>owned by<.*>Contract</);
      expect(html).not.toContain('Your account');
      expect(html).not.toContain('>Contact<');
    });
  });

  it('lists other arguments under their caption', () => {
    expect(
      render({ args: { data: { type: 'string', value: 'hello' } } })
    ).toMatch(/>NFT history card<.*>Other arguments<.*>data<.*>hello</);
  });

  it('has no other arguments caption without arguments', () => {
    expect(render()).not.toContain('Other arguments');
  });
});

const V = `01${'dd'.repeat(32)}`;
const DELEGATORS = ['11', '22', '33'].map(byte => `01${byte.repeat(32)}`);

const reservation = (delegator: string): IAuctionReservation => ({
  delegatorKind: 'publicKey',
  delegator,
  delegatorAccountInfo: null,
  validator: V,
  validatorAccountInfo: null,
  delegationRate: 10
});

const renderAuction = (
  overrides: Partial<ITxSignatureRequestAuctionAction> = {}
) => {
  const action = {
    type: 'AUCTION',
    entryPoint: 'add_reservations',
    contractName: 'Auction',
    contractPackageHash: 'ff'.repeat(32),
    contractHash: null,
    contractLink: null,
    isAmountUnknown: false,
    amount: '0',
    args: {},
    reservations: DELEGATORS.map(reservation),
    ...overrides
  } as ITxSignatureRequestAuctionAction;

  return renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <SignatureRequestAction
        signatureRequest={{ action } as ITxSignatureRequest}
      />
    </ThemeProvider>
  );
};

describe('SignatureRequestAction auction', () => {
  it('lists every reservation in call order below the history card', () => {
    const html = renderAuction();
    const positions = [
      '>Auction history card<',
      '>Reservations<',
      ...DELEGATORS.map(key => `>${key}<`)
    ].map(text => html.indexOf(text));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(html.match(/>Delegator</g)).toHaveLength(3);
    expect(html.match(/>Validator</g)).toHaveLength(3);
    expect(html.match(/>Delegation rate</g)).toHaveLength(3);
    expect(html).toContain('>10%<');
  });

  it('shows a purse delegator in full under its caption', () => {
    const purse = 'cc'.repeat(32);

    expect(
      renderAuction({
        reservations: [
          { ...reservation(purse), delegatorKind: 'purse' as const }
        ]
      })
    ).toMatch(new RegExp(`>Delegator<.*>Purse<.*>${purse}<.*>Validator<`));
  });

  it('has no rate for cancelled reservations', () => {
    const html = renderAuction({
      entryPoint: 'cancel_reservations',
      reservations: [{ ...reservation(DELEGATORS[0]), delegationRate: null }]
    });

    expect(html).toContain('>Reservations<');
    expect(html).not.toContain('Delegation rate');
  });

  it('has no reservations caption without reservations', () => {
    expect(renderAuction({ reservations: null })).not.toContain('Reservations');
  });

  it('lists other arguments under their caption', () => {
    expect(
      renderAuction({ args: { data: { type: 'string', value: 'hello' } } })
    ).toMatch(/>Auction history card<.*>Other arguments<.*>data<.*>hello</);
  });
});

describe('SignatureRequestAction auction keys', () => {
  const A = `01${'aa'.repeat(32)}`;
  const keys = {
    fromValidator: A,
    fromValidatorKeyType: 'publicKey' as const,
    fromValidatorAccountInfo: null,
    toValidator: V,
    toValidatorKeyType: 'publicKey' as const,
    toValidatorAccountInfo: null
  };

  it.each(['change_bid_public_key', 'ChangeBidPublicKey'])(
    'draws both keys of %s in full below the history card',
    entryPoint => {
      const html = renderAuction({
        ...keys,
        entryPoint,
        reservations: null
      });
      const positions = [
        '>Auction history card<',
        '>Current key<',
        `>${A}<`,
        '>New key<',
        `>${V}<`
      ].map(text => html.indexOf(text));

      expect(positions).not.toContain(-1);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
    }
  );

  it.each([
    ['add_bid', 'Bidder'],
    ['withdraw_bid', 'Bidder'],
    ['activate_bid', 'Validator']
  ])('draws the key of %s in full', (entryPoint, label) => {
    expect(renderAuction({ ...keys, entryPoint, reservations: null })).toMatch(
      new RegExp(`>Auction history card<.*>${label}<.*>${V}<`)
    );
  });
});

describe('SignatureRequestAction CEP-18', () => {
  it('shows the spender of an allowance with the key in full', () => {
    const action = {
      type: 'CEP18',
      entryPoint: 'increase_allowance',
      recipientKey: B,
      recipientKeyType: 'accountHash',
      recipientAccountInfo: null,
      ownerKey: null,
      ownerKeyType: null,
      ownerAccountInfo: null,
      isAmountUnknown: false,
      amount: '5000000000',
      formattedDecimalAmount: '5',
      symbol: 'TKN',
      fiatAmount: '',
      args: {}
    } as ITxSignatureRequestCep18Action;

    const html = renderToStaticMarkup(
      <ThemeProvider theme={lightTheme}>
        <SignatureRequestAction
          signatureRequest={{ action } as ITxSignatureRequest}
        />
      </ThemeProvider>
    );

    expect(html).toMatch(new RegExp(`>spender<.*>${B}<`));
  });
});
