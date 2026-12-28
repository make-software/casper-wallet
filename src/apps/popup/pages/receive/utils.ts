import { ITokenWithFiatBalance } from 'casper-wallet-core';

import { formatCep18Tokens } from '@popup/pages/home/components/tokens-list/utils';

import { TokenType } from '@hooks/use-casper-token';

import { isNativeCsprToken } from '@libs/entities/Token';
import { motesToCSPR } from '@libs/ui/utils/formatters';

/** The amount shown for the token being received, looked up by token id. */
export const getReceiveBalance = (
  token: Pick<TokenType, 'id' | 'contractPackageHash'> | null | undefined,
  liquidBalance: string | undefined,
  cep18Tokens: ITokenWithFiatBalance[] | undefined
): string => {
  if (isNativeCsprToken(token)) {
    return liquidBalance ? motesToCSPR(liquidBalance) : '0';
  }

  return (
    formatCep18Tokens(cep18Tokens)?.find(({ id }) => id === token?.id)
      ?.amount ?? '0'
  );
};
