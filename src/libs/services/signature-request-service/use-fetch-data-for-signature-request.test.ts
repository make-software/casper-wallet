import { Transaction } from 'casper-js-sdk';
import { InvalidTransactionJsonError } from 'casper-wallet-core';

import { ErrorMessages } from '@src/constants';

import { sendSdkResponseToSpecificTab } from '@background/send-sdk-response-to-specific-tab';
import { txSignatureRequestRepository } from '@background/signing-repositories';

import { sdkMethod } from '@content/sdk-method';

import { getCoreErrorCopy } from '@libs/services/core-errors';

import { loadSignatureRequest } from './use-fetch-data-for-signature-request';

jest.mock('@background/signing-repositories', () => ({
  txSignatureRequestRepository: { prepareSignatureRequest: jest.fn() }
}));
jest.mock('@background/send-sdk-response-to-specific-tab', () => ({
  sendSdkResponseToSpecificTab: jest.fn()
}));
jest.mock('casper-js-sdk', () => {
  const actual = jest.requireActual('casper-js-sdk');

  return { ...actual, Transaction: { fromJSON: jest.fn() } };
});

const prepareSignatureRequest =
  txSignatureRequestRepository.prepareSignatureRequest as jest.Mock;
const fromJSON = Transaction.fromJSON as jest.Mock;

const params = {
  transactionJson: '{}',
  signingPublicKeyHex: '01ab',
  requestId: 'request-1',
  requestTabId: 7
};

const invalidJson =
  ErrorMessages.signTransaction.INVALID_TRANSACTION_JSON.description;
const prepareFailed = ErrorMessages.signTransaction.PREPARE_FAILED.description;

const expectDappAnswer = (description: string) => {
  expect(sendSdkResponseToSpecificTab).toHaveBeenCalledTimes(1);
  expect(sendSdkResponseToSpecificTab).toHaveBeenCalledWith(
    sdkMethod.signError(Error(description), { requestId: 'request-1' }),
    7
  );
};

describe('loadSignatureRequest', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    fromJSON.mockReturnValue({});
  });

  it('answers the dapp with the invalid JSON error when the SDK cannot parse it', async () => {
    fromJSON.mockImplementation(() => {
      throw new Error('unparseable');
    });

    await expect(loadSignatureRequest(params)).rejects.toHaveProperty(
      'message',
      invalidJson
    );
    expectDappAnswer(invalidJson);
  });

  it('answers the dapp with the invalid JSON error when core rejects the JSON', async () => {
    prepareSignatureRequest.mockRejectedValue(
      new InvalidTransactionJsonError()
    );

    await expect(loadSignatureRequest(params)).rejects.toHaveProperty(
      'message',
      invalidJson
    );
    expectDappAnswer(invalidJson);
  });

  it('shows the core error copy when core rejects with an error key', async () => {
    const error = new Error('errors:timeout-error');
    prepareSignatureRequest.mockRejectedValue(error);

    await expect(loadSignatureRequest(params)).rejects.toHaveProperty(
      'message',
      getCoreErrorCopy(error)?.description
    );
    expectDappAnswer(prepareFailed);
  });

  it('answers any other failure with the couldn’t load error', async () => {
    prepareSignatureRequest.mockRejectedValue(new Error('boom'));

    await expect(loadSignatureRequest(params)).rejects.toHaveProperty(
      'message',
      prepareFailed
    );
    expectDappAnswer(prepareFailed);
  });

  it('logs the original error behind the wallet copy', async () => {
    const error = new Error('boom');
    prepareSignatureRequest.mockRejectedValue(error);
    const consoleError = jest.spyOn(console, 'error').mockImplementation();

    await expect(loadSignatureRequest(params)).rejects.toThrow(prepareFailed);
    expect(consoleError).toHaveBeenCalledWith(
      error,
      'prepare signature request error'
    );
    consoleError.mockRestore();
  });

  it('resolves with the prepared request and sends no response', async () => {
    const request = { id: 'prepared' };
    prepareSignatureRequest.mockResolvedValue(request);

    await expect(loadSignatureRequest(params)).resolves.toBe(request);
    expect(sendSdkResponseToSpecificTab).not.toHaveBeenCalled();
  });

  it('resolves undefined and sends no response without a transaction', async () => {
    await expect(
      loadSignatureRequest({ ...params, transactionJson: undefined })
    ).resolves.toBeUndefined();
    expect(sendSdkResponseToSpecificTab).not.toHaveBeenCalled();
  });
});
