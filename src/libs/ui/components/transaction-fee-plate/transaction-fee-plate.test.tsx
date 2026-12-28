import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { TransactionFeePlate } from './transaction-fee-plate';

let mockRate: number | null = 0.02;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));
jest.mock('@libs/services/balance-service', () => ({
  useFetchWalletBalance: () => ({ currencyRate: { rate: mockRate } })
}));
// The real barrels need a DOM or an extension context.
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  ...jest.requireActual('@libs/ui/components/typography/typography'),
  ...jest.requireActual('@libs/ui/components/tile/tile')
}));

const render = (paymentAmount: string) =>
  renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <TransactionFeePlate paymentAmount={paymentAmount} />
    </ThemeProvider>
  );

beforeEach(() => {
  mockRate = 0.02;
});

describe('TransactionFeePlate', () => {
  it.each([
    ['15', '$0.300'],
    ['4', '$0.080'],
    ['0.1', '$0.002']
  ])('prices a payment of %s CSPR at %s', (paymentAmount, fiat) => {
    expect(render(paymentAmount)).toContain(fiat);
  });

  it('shows no fiat value without a rate', () => {
    mockRate = null;

    expect(render('15')).not.toContain('$');
  });
});
