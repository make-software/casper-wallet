import {
  buildCep18TransferTransactions,
  buildCsprTransferTransactions
} from 'casper-wallet-core';

import { NATIVE_CSPR_TOKEN_ID } from '@libs/entities/Token';

import {
  buildTransferTransactions,
  getTransferTarget
} from './transfer-transactions';

jest.mock('casper-wallet-core', () => ({
  buildCep18TransferTransactions: jest.fn(() => 'cep18'),
  buildCsprTransferTransactions: jest.fn(() => 'native')
}));

const HASH = 'ab'.repeat(32);
const API_VERSION = '2.0.0';

const native = { id: NATIVE_CSPR_TOKEN_ID, name: 'Casper' };
const fakeCasper = {
  id: HASH,
  contractPackageHash: HASH,
  name: 'Casper',
  symbol: 'CSPR',
  decimals: 6
};

const params = {
  network: 'testnet' as const,
  senderPublicKeyHex: `01${'11'.repeat(32)}`,
  recipientPublicKeyHex: `01${'22'.repeat(32)}`,
  amount: '5',
  paymentAmount: '3',
  memo: '42',
  timestamp: '2026-12-28T00:00:00.000Z'
};

beforeEach(() => jest.clearAllMocks());

describe('getTransferTarget', () => {
  it('is null for a missing token and for one without an identity', () => {
    expect(getTransferTarget(null)).toBeNull();
    expect(getTransferTarget(undefined)).toBeNull();
    expect(getTransferTarget({ id: '', contractPackageHash: '' })).toBeNull();
  });
});

describe('buildTransferTransactions', () => {
  it("routes a contract token named 'Casper' to the CEP-18 builder", () => {
    expect(
      buildTransferTransactions({ ...params, token: fakeCasper }, API_VERSION)
    ).toBe('cep18');

    expect(buildCsprTransferTransactions).not.toHaveBeenCalled();
    expect(buildCep18TransferTransactions).toHaveBeenCalledWith(
      {
        network: 'testnet',
        contractPackageHash: HASH,
        paymentAmountMotes: '3000000000',
        recipientPublicKeyHex: params.recipientPublicKeyHex,
        senderPublicKeyHex: params.senderPublicKeyHex,
        transferAmountMotes: '5000000',
        timestamp: params.timestamp
      },
      API_VERSION
    );
  });

  it('routes the native token to the CSPR builder', () => {
    expect(
      buildTransferTransactions({ ...params, token: native }, API_VERSION)
    ).toBe('native');

    expect(buildCep18TransferTransactions).not.toHaveBeenCalled();
    expect(buildCsprTransferTransactions).toHaveBeenCalledWith(
      {
        network: 'testnet',
        memo: '42',
        recipientPublicKeyHex: params.recipientPublicKeyHex,
        senderPublicKeyHex: params.senderPublicKeyHex,
        transferAmountMotes: '5000000000',
        timestamp: params.timestamp
      },
      API_VERSION
    );
  });

  it('fills an empty memo with a numeric id', () => {
    buildTransferTransactions(
      { ...params, token: native, memo: '' },
      API_VERSION
    );

    expect(buildCsprTransferTransactions).toHaveBeenCalledWith(
      expect.objectContaining({ memo: expect.stringMatching(/^\d+$/) }),
      API_VERSION
    );
  });

  it('throws instead of sending CSPR when the token has no identity', () => {
    expect(() =>
      buildTransferTransactions(
        { ...params, token: { id: '', contractPackageHash: '' } },
        API_VERSION
      )
    ).toThrow('Token can not be transferred');

    expect(buildCsprTransferTransactions).not.toHaveBeenCalled();
    expect(buildCep18TransferTransactions).not.toHaveBeenCalled();
  });
});
