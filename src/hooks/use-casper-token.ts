import { SupportedMarketDataProviders } from 'casper-wallet-core';
import { useEffect, useState } from 'react';

import { NATIVE_CSPR_TOKEN_ID } from '@libs/entities/Token';
import { useFetchWalletBalance } from '@libs/services/balance-service';

export type TokenType = {
  id: string;
  contractPackageHash?: string;
  name: string;
  amount: string;
  amountFiat: string | null;
  amountFiatDecimal?: string | null;
  tokenPrice?: string | null;
  tokenPriceProvider?: SupportedMarketDataProviders | null;
  tokenPriceProviderUrl?: string | null;
  symbol: string;
  decimals?: number;
  balance?: string;
  icon: string | null;
};

export const useCasperToken = () => {
  const [casperToken, setCasperToken] = useState<TokenType | null>(null);

  const { accountBalance, currencyRate } = useFetchWalletBalance();

  useEffect(() => {
    setCasperToken({
      id: NATIVE_CSPR_TOKEN_ID,
      contractPackageHash: undefined,
      name: 'Casper',
      amount: accountBalance.liquidFormattedDecimalBalance || '-',
      amountFiat: accountBalance.liquidFormattedFiatBalance,
      amountFiatDecimal: accountBalance.liquidFiatBalance,
      tokenPrice: currencyRate?.rate?.toString(),
      tokenPriceProvider: 'CoinGecko',
      tokenPriceProviderUrl:
        'https://www.coingecko.com/en/coins/casper-network',
      symbol: 'CSPR',
      icon: '/assets/icons/casper.svg'
    });
  }, [
    accountBalance.liquidFormattedDecimalBalance,
    accountBalance.liquidFormattedFiatBalance
  ]);

  return casperToken;
};
