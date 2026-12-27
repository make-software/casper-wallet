import { KeyAlgorithm, PrivateKey } from 'casper-js-sdk';
import {
  LedgerError,
  LedgerEventStatus,
  buildCsprTransferTransactions
} from 'casper-wallet-core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { signTx } from '@libs/services/deployer-service';

import { SignWithLedgerInNewWindowPage } from '.';

const mockState: {
  deploy: string | null;
  transaction: string | null;
  account: object | null;
} = { deploy: null, transaction: null, account: null };
let mockLedgerAction: () => Promise<void>;

jest.mock('react-redux', () => ({
  useSelector: (selector: () => unknown) => selector()
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));
jest.mock('@background/redux/ledger/selectors', () => ({
  selectLedgerDeploy: () => mockState.deploy,
  selectLedgerTransaction: () => mockState.transaction,
  selectLedgerRecipientToSaveOnSuccess: () => null,
  selectLedgerSwapPayload: () => null
}));
jest.mock('@background/redux/settings/selectors', () => ({
  selectActiveNetworkSetting: () => 'Testnet',
  selectCasperNetworkApiVersion: () => '2.0.0',
  selectIsCasper2Network: () => true
}));
jest.mock('@background/redux/vault/selectors', () => ({
  selectVaultActiveAccount: () => mockState.account
}));
jest.mock('@background/redux/utils', () => ({
  dispatchToMainStore: jest.fn()
}));
jest.mock('@background/handlers/vault-secrets', () => ({
  fetchAccountSecretKey: async () => ''
}));
jest.mock('@background/signing-repositories', () => ({}));
jest.mock('@popup/hooks/use-account-actions-with-events', () => ({
  useAccountManager: () => ({})
}));
jest.mock('@hooks/use-ledger', () => ({
  useLedger: ({ ledgerAction }: { ledgerAction: () => Promise<void> }) => {
    mockLedgerAction = ledgerAction;

    return {};
  }
}));
jest.mock('@libs/services/deployer-service', () => ({
  signTx: jest.fn(),
  sendSignedTx: jest.fn()
}));
jest.mock('@libs/services/ledger', () => ({
  LedgerEventStatus: {},
  ledger: {}
}));
jest.mock('@libs/ui/components', () => ({ LedgerConnectionView: () => null }));
jest.mock('./failure-view', () => ({ FailureView: () => null }));
jest.mock('./success-view', () => ({ SuccessView: () => null }));

const signTxMock = jest.mocked(signTx);
const publicKey = PrivateKey.generate(KeyAlgorithm.ED25519).publicKey.toHex();

const startLedgerAction = () => {
  renderToStaticMarkup(<SignWithLedgerInNewWindowPage />);

  return mockLedgerAction();
};

describe('SignWithLedgerInNewWindowPage', () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const { transaction } = buildCsprTransferTransactions(
      {
        network: 'testnet',
        senderPublicKeyHex: publicKey,
        recipientPublicKeyHex: publicKey,
        transferAmountMotes: '2500000000',
        timestamp: '2026-01-01T00:00:00.000Z'
      },
      '2.0.0'
    );

    mockState.transaction = JSON.stringify(transaction.toJSON());
    mockState.deploy = null;
    mockState.account = { name: 'ledger', publicKey, hardware: 'Ledger' };
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('signs a parked transaction that has no deploy fallback', async () => {
    signTxMock.mockRejectedValue(new Error('stop after signing'));

    await startLedgerAction().catch(() => {});

    expect(signTxMock).toHaveBeenCalledTimes(1);
    expect(signTxMock.mock.calls[0][3]).toBeUndefined();
  });

  it('reports a signing refusal that the device never hears about', async () => {
    const refusal = new Error('signing refused before the device');
    signTxMock.mockRejectedValue(refusal);

    await expect(startLedgerAction()).resolves.toBeUndefined();

    expect(consoleError).toHaveBeenCalledWith(
      refusal,
      'ledger permission window submission error'
    );
  });

  it('leaves a Ledger failure to the device view', async () => {
    const failure = new LedgerError({
      status: LedgerEventStatus.SignatureCanceled
    });
    signTxMock.mockRejectedValue(failure);

    await expect(startLedgerAction()).rejects.toBe(failure);

    expect(consoleError).not.toHaveBeenCalled();
  });
});
