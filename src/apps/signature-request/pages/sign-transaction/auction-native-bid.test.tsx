import type {
  ITxSignatureRequest,
  ITxSignatureRequestAuctionAction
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
  ActionContainerWithLink: ({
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
  ),
  AmountRow: ({ amount, symbol }: { amount: string; symbol: string }) => (
    <p>{`${amount} ${symbol}`}</p>
  ),
  ContainerWithAmount: () => null,
  ContractInfoRow: () => null,
  SimpleContainer: () => null
}));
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

const A = `01${'aa'.repeat(32)}`;

const render = (entryPoint: string) => {
  const action = {
    type: 'AUCTION',
    entryPoint,
    contractName: 'Auction',
    contractPackageHash: 'ff'.repeat(32),
    contractHash: null,
    contractLink: null,
    isAmountUnknown: false,
    formattedDecimalAmount: '2.5',
    fiatAmount: '',
    fromValidator: null,
    toValidator: A,
    toValidatorKeyType: 'publicKey',
    toValidatorAccountInfo: null,
    args: {},
    reservations: null
  } as unknown as ITxSignatureRequestAuctionAction;

  return renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <SignatureRequestAction
        signatureRequest={{ action } as ITxSignatureRequest}
      />
    </ThemeProvider>
  );
};

describe('SignatureRequestAction native bid', () => {
  it.each([
    ['AddBid', 'Add bid'],
    ['WithdrawBid', 'Withdraw bid']
  ])('shows the CSPR amount of %s', (entryPoint, title) => {
    const html = render(entryPoint);

    expect(html).toContain(`>${title}<`);
    expect(html).toContain('>2.5 CSPR<');
  });
});
