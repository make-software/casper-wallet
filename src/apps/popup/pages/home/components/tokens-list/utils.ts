import { ITokenWithFiatBalance } from 'casper-wallet-core';

import { isBundledAssetPath } from '@src/utils';

import { TokenType } from '@hooks/use-casper-token';

const CEP18_FALLBACK_ICON = 'assets/icons/cep18-contract-icon.svg';

// A bundled path would render the extension's own artwork, the native CSPR icon included.
const getCep18Icon = (iconUrl: string | null) =>
  iconUrl && !isBundledAssetPath(iconUrl) ? iconUrl : CEP18_FALLBACK_ICON;

export const formatCep18Tokens = (
  cep18Tokens: ITokenWithFiatBalance[] | undefined
): TokenType[] | undefined => {
  return cep18Tokens
    ?.map<TokenType>(token => ({
      id: token.contractPackageHash,
      contractPackageHash: token.contractPackageHash,
      name: token.name,
      balance: token.balance,
      amount: token.formattedDecimalBalance,
      symbol: token.symbol,
      decimals: token.decimals,
      amountFiat: token.formattedFiatBalance,
      amountFiatDecimal: token.fiatBalance,
      tokenPrice: token.fiatPrice?.toString(),
      tokenPriceProvider: token.marketDataProvider,
      tokenPriceProviderUrl: token.marketDataProviderUrl,
      icon: getCep18Icon(token.iconUrl)
    }))
    .sort((a, b) => {
      const first = a.amount.split(',').join('');
      const second = b.amount.split(',').join('');

      return Number(second) - Number(first);
    });
};
