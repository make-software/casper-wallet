import {
  buildCep18TransferTransactions,
  buildCsprTransferTransactions
} from 'casper-wallet-core';

import { TokenType } from '@hooks/use-casper-token';

import { isNativeCsprToken } from '@libs/entities/Token';
import { CSPRtoMotes, multiplyErc20Balance } from '@libs/ui/utils/formatters';

type TransferToken = Pick<TokenType, 'id' | 'contractPackageHash' | 'decimals'>;

type TransferTarget =
  { kind: 'native' } | { kind: 'cep18'; contractPackageHash: string };

/** `null` means the token cannot be sent; it must never fall back to a native transfer. */
export const getTransferTarget = (
  token: TransferToken | null | undefined
): TransferTarget | null => {
  if (isNativeCsprToken(token)) {
    return { kind: 'native' };
  }

  return token?.contractPackageHash
    ? { kind: 'cep18', contractPackageHash: token.contractPackageHash }
    : null;
};

interface TransferParams {
  token: TransferToken | null | undefined;
  network: Parameters<typeof buildCsprTransferTransactions>[0]['network'];
  senderPublicKeyHex: string;
  recipientPublicKeyHex: string;
  /** In whole tokens, as typed by the user. */
  amount: string;
  /** In CSPR; used by CEP-18 transfers only. */
  paymentAmount: string;
  /** Used by native transfers only. */
  memo: string;
  timestamp: string;
}

/** The only place the transfer flow picks a builder, for software and Ledger accounts alike. */
export const buildTransferTransactions = (
  {
    token,
    network,
    senderPublicKeyHex,
    recipientPublicKeyHex,
    amount,
    paymentAmount,
    memo,
    timestamp
  }: TransferParams,
  casperNetworkApiVersion: string
) => {
  const target = getTransferTarget(token);

  if (!target) {
    throw new Error('Token can not be transferred');
  }

  if (target.kind === 'native') {
    return buildCsprTransferTransactions(
      {
        network,
        memo: memo || Date.now().toString(),
        recipientPublicKeyHex,
        senderPublicKeyHex,
        transferAmountMotes: CSPRtoMotes(amount),
        timestamp
      },
      casperNetworkApiVersion
    );
  }

  return buildCep18TransferTransactions(
    {
      network,
      contractPackageHash: target.contractPackageHash,
      paymentAmountMotes: CSPRtoMotes(paymentAmount),
      recipientPublicKeyHex,
      senderPublicKeyHex,
      transferAmountMotes:
        multiplyErc20Balance(amount, token?.decimals ?? 0) ?? '0',
      timestamp
    },
    casperNetworkApiVersion
  );
};
