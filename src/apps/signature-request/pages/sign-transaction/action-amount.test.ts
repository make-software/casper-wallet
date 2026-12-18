import type {
  ITxSignatureRequestAuctionAction,
  ITxSignatureRequestCasperMarketAction,
  ITxSignatureRequestCep18Action
} from 'casper-wallet-core';

import { shouldShowActionAmount } from './action-amount';

const cep18 = (isAmountUnknown: boolean): ITxSignatureRequestCep18Action => ({
  type: 'CEP18',
  entryPoint: 'transfer',
  isAmountUnknown,
  amount: isAmountUnknown ? 'N/A' : '1000000000',
  decimalAmount: isAmountUnknown ? 'N/A' : '1',
  formattedDecimalAmount: isAmountUnknown ? 'N/A' : '1',
  fiatAmount: '',
  decimals: 9,
  symbol: 'TKN',
  contractName: 'Token',
  iconUrl: null,
  recipientKey: '',
  recipientKeyType: 'publicKey',
  recipientAccountInfo: null,
  contractPackageHash: null,
  contractHash: null,
  contractLink: null,
  ownerKey: null,
  ownerKeyType: null,
  ownerAccountInfo: null,
  args: {}
});

const auction = (
  isAmountUnknown: boolean
): ITxSignatureRequestAuctionAction => ({
  type: 'AUCTION',
  entryPoint: 'delegate',
  isAmountUnknown,
  contractName: 'auction',
  fromValidator: null,
  fromValidatorKeyType: 'publicKey',
  fromValidatorAccountInfo: null,
  toValidator: null,
  toValidatorKeyType: 'publicKey',
  toValidatorAccountInfo: null,
  decimals: 9,
  symbol: 'CSPR',
  amount: isAmountUnknown ? 'N/A' : '1000000000',
  decimalAmount: isAmountUnknown ? 'N/A' : '1',
  formattedDecimalAmount: isAmountUnknown ? 'N/A' : '1',
  fiatAmount: '',
  contractPackageHash: null,
  contractHash: null,
  contractLink: null,
  args: {},
  reservations: null
});

const market = (
  isAmountUnknown: boolean
): ITxSignatureRequestCasperMarketAction => ({
  type: 'CSPR_MARKET',
  entryPoint: 'accept_offer',
  isAmountUnknown,
  amount: isAmountUnknown ? 'N/A' : '1000000000',
  decimalAmount: isAmountUnknown ? 'N/A' : '1',
  formattedDecimalAmount: isAmountUnknown ? 'N/A' : '1',
  fiatAmount: '',
  contractName: 'Market',
  amountOfNFTs: 1,
  offererHash: '',
  offererHashType: 'publicKey',
  offererAccountInfo: null,
  collectionHash: '',
  nftTokenIds: [],
  nftTokenUrlsMap: {},
  iconUrl: null,
  contractPackageHash: null,
  contractHash: null,
  contractLink: null,
  collectionName: null
});

describe('shouldShowActionAmount', () => {
  it('hides the amount of a CEP-18 action core marked unknown', () => {
    expect(shouldShowActionAmount(cep18(true))).toBe(false);
  });

  it('shows the amount of a CEP-18 action with a known amount', () => {
    expect(shouldShowActionAmount(cep18(false))).toBe(true);
  });

  it('hides the amount of an auction action core marked unknown', () => {
    expect(shouldShowActionAmount(auction(true))).toBe(false);
  });

  it('hides the amount of a CSPR.market action core marked unknown', () => {
    expect(shouldShowActionAmount(market(true))).toBe(false);
  });
});
