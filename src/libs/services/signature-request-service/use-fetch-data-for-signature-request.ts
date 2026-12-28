import { useQuery } from '@tanstack/react-query';
import { Transaction } from 'casper-js-sdk';
import {
  ITxSignatureRequest,
  InvalidTransactionJsonError
} from 'casper-wallet-core';

import { ErrorMessages } from '@src/constants';

import { sendSdkResponseToSpecificTab } from '@background/send-sdk-response-to-specific-tab';
import { txSignatureRequestRepository } from '@background/signing-repositories';

import { sdkMethod } from '@content/sdk-method';

import { getCoreErrorCopy } from '@libs/services/core-errors';

interface IUseFetchDataForSignatureRequestParams {
  signingPublicKeyHex: string;
  requestId: string;
  requestTabId: number;
  transactionJson?: string;
  onTransactionParsed?: (tx: Transaction) => void;
}

/**
 * Builds the signature request for `transactionJson`. On failure the dapp is answered with a
 * `signError` and the returned promise rejects with wallet copy, never an `errors:` key.
 */
export const loadSignatureRequest = async ({
  requestId,
  requestTabId,
  transactionJson,
  signingPublicKeyHex,
  onTransactionParsed
}: IUseFetchDataForSignatureRequestParams): Promise<
  ITxSignatureRequest | undefined
> => {
  if (!transactionJson) {
    return;
  }

  const answerDapp = (description: string) =>
    sendSdkResponseToSpecificTab(
      sdkMethod.signError(Error(description), { requestId }),
      requestTabId
    );
  const { INVALID_TRANSACTION_JSON, PREPARE_FAILED } =
    ErrorMessages.signTransaction;
  let isParsed = false;

  try {
    const tx = Transaction.fromJSON(transactionJson);
    isParsed = true;
    onTransactionParsed && onTransactionParsed(tx);

    return await txSignatureRequestRepository.prepareSignatureRequest({
      transactionJson,
      signingPublicKeyHex,
      withProxyHeader: false
    });
  } catch (e) {
    console.error(e, 'prepare signature request error');

    if (!isParsed || e instanceof InvalidTransactionJsonError) {
      answerDapp(INVALID_TRANSACTION_JSON.description);
      throw Error(INVALID_TRANSACTION_JSON.description);
    }

    answerDapp(PREPARE_FAILED.description);
    throw Error(getCoreErrorCopy(e)?.description ?? PREPARE_FAILED.description);
  }
};

export const useFetchDataForSignatureRequest = (
  params: IUseFetchDataForSignatureRequestParams
) => {
  const { transactionJson, signingPublicKeyHex, requestId } = params;
  const { data: signatureRequest, isFetching: isLoadingSignatureRequest } =
    useQuery({
      queryKey: [
        'FetchDataForSignatureRequest',
        transactionJson,
        signingPublicKeyHex,
        requestId
      ],
      queryFn: () => loadSignatureRequest(params),
      enabled: Boolean(transactionJson && signingPublicKeyHex),
      refetchInterval: false,
      throwOnError: true
    });

  return {
    signatureRequest,
    isLoadingSignatureRequest
  };
};
