import type {
  ITxSignatureRequest,
  ITxSignatureRequestAccountAuthority,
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
jest.mock('react-inlinesvg', () => ({ __esModule: true, default: () => null }));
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
  SignatureRequestAction: () => <div>action card</div>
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

const FIXED_PAYMENT: ITxSignatureRequestPayment = {
  kind: 'fixed',
  gasPriceTolerance: 1,
  additionalComputationFactor: 0
};

const render = (
  payment: ITxSignatureRequestPayment,
  accountAuthority: ITxSignatureRequestAccountAuthority[] = []
) =>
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
            payment,
            accountAuthority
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
    const html = render(FIXED_PAYMENT);

    expect(html).toContain('Set by the network');
    expect(html).toContain('The network sets this transaction’s cost');
    expect(html).not.toContain('N/A');
  });
});

describe('SignatureRequestContent authority notices', () => {
  it('shows every notice in order between the header and the action card', () => {
    const html = render(FIXED_PAYMENT, ['customPayment', 'upgradableTarget']);
    const positions = [
      'Signature Request',
      'Custom payment code',
      'Contract can be changed by its owner',
      'action card'
    ].map(text => html.indexOf(text));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('shows no notice when there is no reason', () => {
    expect(render(FIXED_PAYMENT)).not.toContain('Custom payment code');
  });
});
