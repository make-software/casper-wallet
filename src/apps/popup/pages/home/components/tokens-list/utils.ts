import { ITokenWithFiatBalance } from 'casper-wallet-core';

import { isBundledAssetPath } from '@src/utils';

import { TokenType } from '@hooks/use-casper-token';

const CEP18_FALLBACK_ICON = 'assets/icons/cep18-contract-icon.svg';

// U+2800 is the blank braille cell: a symbol by category, but drawn as a space
const INVISIBLE_CHARS = /[\p{Default_Ignorable_Code_Point}\p{Cf}\u2800]/gu;

const DIRECTION_CONTROLS = /\p{Bidi_Control}/gu;

const isNativeCsprLabel = (label: string) =>
  ['casper', 'cspr'].includes(label.normalize('NFKC').trim().toLowerCase());

/**
 * A contract picks its own name and symbol, so one that copies native CSPR is marked,
 * and none keeps the direction controls that could make it read as another.
 */
const getCep18Label = (label: string) => {
  const visible = label.replace(INVISIBLE_CHARS, '').trim();

  return isNativeCsprLabel(visible)
    ? `${visible} (CEP-18)`
    : label.replace(DIRECTION_CONTROLS, '');
};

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
      name: getCep18Label(token.name),
      balance: token.balance,
      amount: token.formattedDecimalBalance,
      symbol: getCep18Label(token.symbol),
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
