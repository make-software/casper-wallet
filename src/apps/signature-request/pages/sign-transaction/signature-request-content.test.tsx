import type {
  ITxSignatureRequest,
  ITxSignatureRequestPayment
} from 'casper-wallet-core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { SignatureRequestContent } from './signature-request-content';

jest.mock('react-i18next', () => ({
  Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTranslation: () => ({ t: (key: string) => key })
}));
// The real modules need a DOM or an extension context.
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  ...jest.requireActual('@libs/ui/components/tile/tile'),
  Hash: () => null,
  HashVariant: {},
  SvgIcon: () => null,
  List: ({
    rows,
    renderRow
  }: {
    rows: { id: string }[];
    renderRow: (row: { id: string }) => React.ReactNode;
  }) => <>{rows.map(renderRow)}</>
}));
jest.mock('./signature-request-action', () => ({
  SignatureRequestAction: () => null
}));
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));
jest.mock('@libs/ui/components/maybe-link/maybe-link', () => ({
  MaybeLink: () => null
}));
jest.mock('@libs/ui/components/portal-tooltip/portal-tooltip', () => ({
  PortalTooltip: ({ title }: { title: React.ReactNode }) => <>{title}</>
}));
jest.mock('@libs/ui/components/site-favicon-badge/site-favicon-badge', () => ({
  getFaviconUrlFromOrigin: () => null
}));

const render = (payment: ITxSignatureRequestPayment) =>
  renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <SignatureRequestContent
        signatureRequest={
          {
            chainName: 'casper',
            txHash: 'hash',
            signingKey: '01aa',
            senderKey: '01aa',
            expires: '2030-01-01T00:00:00.000Z',
            signaturesCollected: [],
            formattedPaymentAmount: 'N/A',
            payment
          } as unknown as ITxSignatureRequest
        }
        signingPublicKeyHex="01aa"
        origin={null}
        handlePressShowRawJson={() => {}}
      />
    </ThemeProvider>
  );

describe('SignatureRequestContent fee', () => {
  it('takes the fee row and tooltip from the payment model', () => {
    const html = render({
      kind: 'fixed',
      gasPriceTolerance: 1,
      additionalComputationFactor: 0
    });

    expect(html).toContain('Set by the network');
    expect(html).toContain('The network sets this transaction’s cost');
    expect(html).not.toContain('N/A');
  });
});
