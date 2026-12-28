import { ITokenWithFiatBalance } from 'casper-wallet-core';

import { isBundledAssetPath } from '@src/utils';

import { TokenType } from '@hooks/use-casper-token';

const CEP18_FALLBACK_ICON = 'assets/icons/cep18-contract-icon.svg';

// U+2800 and U+FFFC are symbols by category, but the first is blank and the second draws nothing
const HIDDEN_CHARS =
  /[\p{Default_Ignorable_Code_Point}\p{Cf}\p{Cc}\u2800\uFFFC]/gu;

const DIRECTION_CONTROLS = /\p{Bidi_Control}/gu;

const stripHidden = (label: string) => label.replace(HIDDEN_CHARS, '').trim();

const readsAsNativeCspr = (label: string) => {
  const text = stripHidden(label).normalize('NFKC').trim().toLowerCase();

  return text === 'casper' || text.includes('cspr');
};

/**
 * A contract picks its own name and symbol, so both are marked when either one could be taken for
 * native CSPR. This only labels the token: `isNativeCsprToken` decides what it is.
 */
const getCep18Labels = ({
  name,
  symbol
}: Pick<ITokenWithFiatBalance, 'name' | 'symbol'>) => {
  const getLabel = [name, symbol].some(readsAsNativeCspr)
    ? (label: string) => `${stripHidden(label)} (CEP-18)`
    : (label: string) => label.replace(DIRECTION_CONTROLS, '');

  return { name: getLabel(name), symbol: getLabel(symbol) };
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
      ...getCep18Labels(token),
      balance: token.balance,
      amount: token.formattedDecimalBalance,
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
