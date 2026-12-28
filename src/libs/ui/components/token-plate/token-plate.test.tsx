import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from 'styled-components';

import { TokenType } from '@hooks/use-casper-token';

import { NATIVE_CSPR_TOKEN_ID } from '@libs/entities/Token';
import { lightTheme } from '@libs/ui/theme-config';

import { TokenPlate } from './token-plate';

const HASH = 'ab'.repeat(32);

// The real barrels need a DOM or an extension context.
jest.mock('@hooks/use-casper-token', () => ({}));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () => ({
  Typography: ({
    children,
    loading
  }: {
    children: React.ReactNode;
    loading?: boolean;
  }) => (loading ? <i>loading</i> : <span>{children}</span>),
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  RemoteIcon: () => null,
  SvgIcon: () => null
}));

const render = (token: Partial<TokenType>) =>
  renderToStaticMarkup(
    <ThemeProvider theme={lightTheme}>
      <TokenPlate
        token={{
          id: HASH,
          name: 'Casper',
          symbol: 'CSPR',
          amount: '1',
          amountFiat: null,
          icon: null,
          ...token
        }}
      />
    </ThemeProvider>
  );

describe('TokenPlate', () => {
  it('waits for the fiat value of the native token', () => {
    expect(render({ id: NATIVE_CSPR_TOKEN_ID })).toContain('loading');
  });

  it("does not wait for one on a contract token named 'Casper'", () => {
    expect(render({ contractPackageHash: HASH })).not.toContain('loading');
  });
});
