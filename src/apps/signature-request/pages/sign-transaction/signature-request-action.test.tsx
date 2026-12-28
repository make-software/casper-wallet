import type {
  ITxSignatureRequest,
  ITxSignatureRequestCasperMarketAction
} from 'casper-wallet-core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { DeployActionEntryPointNameMap } from '@src/constants';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestAction } from './signature-request-action';

// The real modules need a store and an extension context; only the amount matters here.
jest.mock('@popup/pages/deploy-details/components/common', () => ({
  AmountRow: ({ amount, symbol }: { amount: string; symbol: string }) => (
    <span>{`${amount} ${symbol}`}</span>
  ),
  ContractInfoRow: () => null,
  NftInfoRow: () => null,
  SimpleContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  )
}));
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/default-action-rows',
  () => ({
    DefaultActionRows: ({
      title,
      wrapTitle
    }: {
      title: string;
      wrapTitle?: boolean;
    }) => <h2 data-wraps={Boolean(wrapTitle)}>{title}</h2>
  })
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/native-transfer-action-rows',
  () => ({ NativeTransferActionRows: () => null })
);
jest.mock(
  '@popup/pages/deploy-details/components/action-rows/nft-actions-rows',
  () => ({ NftActionsRows: () => null })
);
jest.mock('./associated-keys-action-rows', () => ({
  AssociatedKeysActionRows: () => null
}));
jest.mock('./cep18-signature-action-rows', () => ({
  Caption: () => null,
  Cep18SignatureActionRows: () => null,
  PartyRow: () => null
}));
jest.mock('./signature-request-args', () => ({
  SignatureRequestArgs: () => null
}));
jest.mock('./unknown-contract-action-rows', () => ({
  UnknownContractActionRows: ({ title }: { title: string }) => <h2>{title}</h2>
}));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () =>
  jest.requireActual('@libs/ui/components/tile/tile')
);

const render = (amount: string, entryPoint = 'accept_offer') => {
  const action: ITxSignatureRequestCasperMarketAction = {
    type: 'CSPR_MARKET',
    entryPoint,
    isAmountUnknown: amount === 'N/A',
    amount,
    decimalAmount: amount,
    formattedDecimalAmount: amount,
    fiatAmount: '',
    contractName: 'Market',
    amountOfNFTs: 1,
    offererHash: '',
    offererHashType: 'publicKey',
    offererAccountInfo: null,
    collectionHash: '',
    nftTokenIds: [],
    nftTokenUrlsMap: {},
    iconUrl: null,
    contractPackageHash: null,
    contractHash: null,
    contractLink: null,
    collectionName: null
  };

  return renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <SignatureRequestAction
        signatureRequest={{ action } as ITxSignatureRequest}
      />
    </ThemeProvider>
  );
};

describe('SignatureRequestAction CSPR.market offer', () => {
  it('shows a known amount', () => {
    expect(render('1')).toContain('1 CSPR');
  });

  it('asks for the title of an entry point it does not list to be broken', () => {
    const entryPoint = 'e'.repeat(102);

    expect(render('1', entryPoint)).toContain(
      `<h2 data-wraps="true">${entryPoint}</h2>`
    );
  });

  it('never prints an unreadable amount', () => {
    expect(render('N/A')).not.toContain('N/A');
  });
});

describe('SignatureRequestAction title', () => {
  const titleOf = (entryPoint: string) =>
    renderToStaticMarkup(
      <ThemeProvider theme={lightTheme}>
        <SignatureRequestAction
          signatureRequest={
            {
              action: { type: 'UNKNOWN', entryPoint, args: {} }
            } as unknown as ITxSignatureRequest
          }
        />
      </ThemeProvider>
    );

  it('shows the invisible characters of an entry point it has no name for', () => {
    expect(titleOf('transfer\u200B')).toContain('<h2>transfer\\u200B</h2>');
  });

  it('keeps the name it has for a known entry point', () => {
    expect(titleOf('transfer')).toContain(
      `<h2>${DeployActionEntryPointNameMap.transfer}</h2>`
    );
  });
});
