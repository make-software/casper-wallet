import type {
  ITxSignatureRequest,
  ITxSignatureRequestNFTAction
} from 'casper-wallet-core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestAction } from './signature-request-action';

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
  selectVaultAccounts: () => []
}));
jest.mock('@background/redux/contacts/selectors', () => ({
  selectAllContacts: () => []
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
  SimpleContainer: () => null
}));
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/auction-action-rows',
  () => ({ AuctionActionRows: () => null })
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
  () => ({ NftActionsRows: () => <p>NFT history card</p> })
);
jest.mock('./associated-keys-action-rows', () => ({
  AssociatedKeysActionRows: () => null
}));
jest.mock('./unknown-contract-action-rows', () => ({
  UnknownContractActionRows: () => null
}));

const B = 'bb'.repeat(32);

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
        signatureRequest={{ action } as ITxSignatureRequest}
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

  it('has no owner row without an owner', () => {
    expect(render({ ownerKey: null, ownerKeyType: null })).not.toContain(
      'owned by'
    );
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
