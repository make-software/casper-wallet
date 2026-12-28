import { Deploy } from 'casper-js-sdk';
import React, { ReactElement, ReactNode, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { fetchAccountSecretKey } from '@background/handlers/vault-secrets';
import {
  ledgerDeployChanged,
  ledgerRecipientToSaveOnSuccessChanged,
  ledgerTransactionChanged
} from '@background/redux/ledger/actions';
import { dispatchToMainStore } from '@background/redux/utils';

import { createAsymmetricKeys } from '@libs/crypto/create-asymmetric-key';
import { NATIVE_CSPR_TOKEN_ID } from '@libs/entities/Token';
import { HeaderPopup } from '@libs/layout';
import { signTx } from '@libs/services/deployer-service';
import { HardwareWalletType } from '@libs/types/account';
import { Button } from '@libs/ui/components';

import { TransferPage } from '.';
import { AmountStep } from './amount-step';
import { RecipientStep } from './recipient-step';
import { TokenStep } from './token-step';
import { buildTransferTransactions } from './transfer-transactions';

let mockAccount: { name: string; publicKey: string; hardware?: string };
let mockBeforeLedgerAction: () => Promise<void>;
let mockLedgerSubmit: () => void;

jest.mock('react-redux', () => ({
  useSelector: (selector: () => unknown) => selector()
}));
jest.mock('react-i18next', () => ({
  Trans: () => null,
  useTranslation: () => ({ t: (key: string) => key })
}));
jest.mock('@background/redux/contacts/selectors', () => ({
  selectAllContactsPublicKeys: () => []
}));
jest.mock('@background/redux/rate-app/selectors', () => ({
  selectAskForReviewAfter: () => null,
  selectRatedInStore: () => false
}));
jest.mock('@background/redux/settings/selectors', () => ({
  selectActiveNetworkSetting: () => 'Testnet',
  selectCasperNetworkApiVersion: () => '2.0.0'
}));
jest.mock('@background/redux/vault/selectors', () => ({
  selectIsActiveAccountFromLedger: () => mockAccount.hardware != null,
  selectVaultAccountsPublicKeys: () => [],
  selectVaultActiveAccount: () => mockAccount
}));
jest.mock('@background/redux/utils', () => ({
  dispatchToMainStore: jest.fn()
}));
jest.mock('@background/handlers/vault-secrets', () => ({
  fetchAccountSecretKey: jest.fn()
}));
jest.mock('@popup/hooks/use-account-actions-with-events', () => ({
  useAccountManager: () => ({})
}));
jest.mock('@popup/hooks/use-home-tab', () => ({ useHomeTab: () => ({}) }));
jest.mock('@popup/router', () => ({
  RouterPath: {},
  useTypedLocation: () => ({}),
  useTypedNavigate: () => jest.fn()
}));
jest.mock('@hooks/use-casper-token', () => ({
  useCasperToken: () => null
}));
jest.mock('@hooks/use-ledger', () => ({
  useLedger: ({
    beforeLedgerActionCb
  }: {
    beforeLedgerActionCb: () => Promise<void>;
  }) => {
    mockBeforeLedgerAction = beforeLedgerActionCb;

    return { makeSubmitLedgerAction: () => mockLedgerSubmit };
  }
}));
jest.mock('@hooks/use-submit-button', () => ({
  useSubmitButton: () => ({ setIsSubmitButtonDisable: jest.fn() })
}));
jest.mock('@libs/crypto/create-asymmetric-key', () => ({
  createAsymmetricKeys: jest.fn(() => 'keys')
}));
jest.mock('@libs/layout', () => ({
  AlignedFlexRow: () => null,
  CenteredFlexRow: () => null,
  FooterButtonsContainer: () => null,
  HeaderPopup: () => null,
  HeaderSubmenuBarNavLink: () => null,
  PopupLayout: () => null,
  SpacingSize: {},
  VerticalSpaceContainer: () => null
}));
jest.mock('@libs/services/core-errors', () => ({}));
jest.mock('@libs/services/deployer-service', () => ({
  getDateForDeploy: async () => '2026-01-01T00:00:00.000Z',
  sendSignedTx: async () => 'hash',
  signTx: jest.fn(async () => 'signed')
}));
jest.mock('@libs/ui/components', () => ({
  Button: () => null,
  LedgerEventView: () => null,
  SvgIcon: () => null,
  TransferSuccessScreen: () => null,
  Typography: () => null,
  renderLedgerFooter: () => null
}));
jest.mock('@libs/ui/utils', () => ({ motesToCSPR: () => '0' }));
jest.mock('./amount-step', () => ({ AmountStep: () => null }));
jest.mock('./confirm-step', () => ({ ConfirmStep: () => null }));
jest.mock('./recipient-step', () => ({ RecipientStep: () => null }));
jest.mock('./token-step', () => ({ TokenStep: () => null }));
jest.mock('./transfer-transactions', () => ({
  ...jest.requireActual('./transfer-transactions'),
  buildTransferTransactions: jest.fn(() => ({
    transaction: { toJSON: () => ({ parked: 'transaction' }) },
    fallbackDeploy: 'fallback-deploy'
  }))
}));

const token = { id: 'ab', contractPackageHash: 'ab', decimals: 6 };
const RECIPIENT = `01${'22'.repeat(32)}`;

const expectedParams = {
  token,
  network: 'testnet',
  senderPublicKeyHex: 'sender-public-key',
  recipientPublicKeyHex: RECIPIENT,
  amount: '5',
  paymentAmount: '3',
  memo: '42',
  timestamp: '2026-01-01T00:00:00.000Z'
};

const findElement = (node: ReactNode, type: unknown): ReactElement<any> => {
  const search = (current: ReactNode): ReactElement<any> | undefined => {
    if (Array.isArray(current)) {
      return current.map(search).find(Boolean);
    }

    if (!isValidElement<{ children?: ReactNode }>(current)) {
      return undefined;
    }

    return current.type === type ? current : search(current.props.children);
  };

  const found = search(node);

  if (found == null) {
    throw new Error('Element not found');
  }

  return found;
};

/** Fills in every step of the page and returns the confirm CTA's handler. */
const renderConfirmHandler = (): (() => Promise<void>) => {
  let pass = 0;
  let onConfirm: (() => Promise<void>) | undefined;

  // The page runs as part of Driver, so its handlers may set state while Driver renders.
  const Driver = () => {
    const page = TransferPage();
    const step = (type: unknown) =>
      findElement(page.props.renderContent(), type).props;
    const button = () => findElement(page.props.renderFooter(), Button).props;

    pass += 1;

    if (pass === 1) {
      step(TokenStep).setSelectedToken(token);
    } else if (pass === 3) {
      step(RecipientStep).setRecipientPublicKey(RECIPIENT);
    } else if (pass === 5) {
      step(AmountStep).setAmount('5');
      step(AmountStep).setPaymentAmount('3');
      step(AmountStep).setTransferIdMemo('42');
    } else if (pass < 7) {
      button().onClick();
    } else {
      onConfirm = button().onClick;
    }

    return null;
  };

  renderToStaticMarkup(<Driver />);

  return onConfirm!;
};

/** The balance that the token step's header shows once `selected` is chosen. */
const renderHeaderBalance = (selected: unknown) => {
  let balance: unknown;

  const Driver = () => {
    const page = TransferPage();
    const header = findElement(page.props.renderHeader(), HeaderPopup);

    balance = header.props.renderSubmenuBarItems().props.tokenBalance;

    if (!Driver.selected) {
      Driver.selected = true;
      findElement(page.props.renderContent(), TokenStep).props.setSelectedToken(
        selected
      );
    }

    return null;
  };
  Driver.selected = false;

  renderToStaticMarkup(<Driver />);

  return balance;
};

beforeEach(() => jest.clearAllMocks());

describe('TransferPage', () => {
  it.each([
    ['a contract token', { id: 'ab', contractPackageHash: 'ab' }],
    ['a token without a contract hash', { id: '', contractPackageHash: '' }]
  ])('shows the balance of %s in the header', (_, identity) => {
    mockAccount = { name: 'Account 1', publicKey: 'sender-public-key' };

    expect(
      renderHeaderBalance({ ...identity, amount: '3', symbol: 'NOH' })
    ).toEqual({ amount: '3', symbol: 'NOH' });
  });

  it('leaves the header on the CSPR balance for the native token', () => {
    mockAccount = { name: 'Account 1', publicKey: 'sender-public-key' };

    expect(
      renderHeaderBalance({
        id: NATIVE_CSPR_TOKEN_ID,
        amount: '5',
        symbol: 'CSPR'
      })
    ).toBeNull();
  });

  it('builds and signs the entered transfer for a software account', async () => {
    mockAccount = { name: 'Account 1', publicKey: 'sender-public-key' };
    jest.mocked(fetchAccountSecretKey).mockResolvedValue('secret-key');

    await renderConfirmHandler()();

    expect(fetchAccountSecretKey).toHaveBeenCalledWith('Account 1');
    expect(createAsymmetricKeys).toHaveBeenCalledWith(
      'sender-public-key',
      'secret-key'
    );
    expect(buildTransferTransactions).toHaveBeenCalledWith(
      expectedParams,
      '2.0.0'
    );
    expect(signTx).toHaveBeenCalledWith(
      expect.anything(),
      'keys',
      mockAccount,
      'fallback-deploy',
      undefined
    );
  });

  it('parks the entered transfer for a Ledger account', async () => {
    mockAccount = {
      name: 'Ledger 1',
      publicKey: 'sender-public-key',
      hardware: HardwareWalletType.Ledger
    };
    mockLedgerSubmit = jest.fn();
    jest.spyOn(Deploy, 'toJSON').mockReturnValue({ parked: 'deploy' });

    renderConfirmHandler();
    await mockBeforeLedgerAction();

    expect(buildTransferTransactions).toHaveBeenCalledWith(
      expectedParams,
      '2.0.0'
    );
    expect(dispatchToMainStore).toHaveBeenCalledWith(
      ledgerTransactionChanged(JSON.stringify({ parked: 'transaction' }))
    );
    expect(dispatchToMainStore).toHaveBeenCalledWith(
      ledgerDeployChanged(JSON.stringify({ parked: 'deploy' }))
    );
    expect(dispatchToMainStore).toHaveBeenCalledWith(
      ledgerRecipientToSaveOnSuccessChanged(RECIPIENT)
    );
  });
});
