import React, { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Cep18ActionRows } from './cep18-action-rows';

// The real rows need a store and an extension context; only the amount matters here.
jest.mock('@popup/pages/deploy-details/components/common', () => ({
  AmountRow: ({ amount, symbol }: { amount: string; symbol: string }) => (
    <span>{`${amount} ${symbol}`}</span>
  ),
  ContractInfoRow: () => null,
  SimpleContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  )
}));
jest.mock('./default-action-rows', () => ({ DefaultActionRows: () => null }));
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));

const render = (
  entryPoint: ComponentProps<typeof Cep18ActionRows>['entryPoint'],
  isAmountUnknown?: boolean
) =>
  renderToStaticMarkup(
    <Cep18ActionRows
      title="Action"
      entryPoint={entryPoint}
      recipientKey=""
      contractPackageHash=""
      contractName="Token"
      formattedDecimalAmount={isAmountUnknown ? 'N/A' : '1'}
      recipientAccountInfo={null}
      symbol="TKN"
      iconUrl={null}
      isAmountUnknown={isAmountUnknown}
    />
  );

describe.each(['transfer', 'mint', 'approve', 'burn'] as const)(
  'Cep18ActionRows %s amount',
  entryPoint => {
    it('is hidden when marked unknown', () => {
      expect(render(entryPoint, true)).not.toContain('N/A');
    });

    it('is shown when marked known', () => {
      expect(render(entryPoint, false)).toContain('1 TKN');
    });

    it('is shown when the flag is omitted', () => {
      expect(render(entryPoint)).toContain('1 TKN');
    });
  }
);
