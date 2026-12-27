import React, { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { AuctionActionRows } from './auction-action-rows';

// The real rows need a store and an extension context; only the amount matters here.
jest.mock('@popup/pages/deploy-details/components/common', () => {
  const Container = ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  );

  return {
    ActionContainerWithLink: Container,
    SimpleContainer: Container,
    AmountRow: ({ amount }: { amount: string }) => <span>{amount} CSPR</span>,
    ContainerWithAmount: ({
      amount,
      children
    }: {
      amount: string;
      children: React.ReactNode;
    }) => (
      <div>
        <span>{amount} CSPR</span>
        {children}
      </div>
    )
  };
});
jest.mock('./default-action-rows', () => ({ DefaultActionRows: () => null }));
jest.mock('@libs/ui/components/account-info-row/account-info-row', () => ({
  AccountInfoRow: () => null
}));

const render = (
  entryPoint: ComponentProps<typeof AuctionActionRows>['entryPoint'],
  isAmountUnknown?: boolean
) =>
  renderToStaticMarkup(
    <AuctionActionRows
      title="Action"
      entryPoint={entryPoint}
      formattedDecimalAmount={isAmountUnknown ? 'N/A' : '1'}
      fiatAmount=""
      fromValidator={null}
      toValidator={null}
      fromValidatorAccountInfo={null}
      toValidatorAccountInfo={null}
      contractName="auction"
      contractPackageHash=""
      isAmountUnknown={isAmountUnknown}
    />
  ).replace(/<!-- -->/g, '');

describe.each([
  'add_bid',
  'withdraw_bid',
  'activate_bid',
  'delegate',
  'undelegate',
  'redelegate'
] as const)('AuctionActionRows %s amount', entryPoint => {
  it('is hidden when marked unknown', () => {
    expect(render(entryPoint, true)).not.toContain('N/A');
  });

  it('is shown when marked known', () => {
    expect(render(entryPoint, false)).toContain('1 CSPR');
  });

  it('is shown when the flag is omitted', () => {
    expect(render(entryPoint)).toContain('1 CSPR');
  });
});
