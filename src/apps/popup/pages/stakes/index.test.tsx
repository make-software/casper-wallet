import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  ledgerDeployChanged,
  ledgerTransactionChanged
} from '@background/redux/ledger/actions';
import { dispatchToMainStore } from '@background/redux/utils';

import { StakesPage } from '.';

let mockBeforeLedgerAction: () => Promise<void>;

jest.mock('casper-wallet-core', () => ({
  ...jest.requireActual('casper-wallet-core'),
  buildAuctionManagerTransactions: () => ({
    transaction: { toJSON: () => ({ parked: true }) },
    fallbackDeploy: undefined
  })
}));
jest.mock('react-redux', () => ({
  useSelector: (selector: () => unknown) => selector()
}));
jest.mock('react-i18next', () => ({
  Trans: () => null,
  useTranslation: () => ({ t: (key: string) => key })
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
  selectIsActiveAccountFromLedger: () => true,
  selectVaultActiveAccount: () => ({ publicKey: 'public-key' })
}));
jest.mock('@background/redux/utils', () => ({
  dispatchToMainStore: jest.fn()
}));
jest.mock('@background/handlers/vault-secrets', () => ({}));
jest.mock('@popup/hooks/use-account-actions-with-events', () => ({
  useAccountManager: () => ({})
}));
jest.mock('@popup/hooks/use-home-tab', () => ({ useHomeTab: () => ({}) }));
jest.mock('@popup/router', () => ({
  RouterPath: {},
  useTypedNavigate: () => jest.fn()
}));
jest.mock('@popup/pages/stakes/amount-step', () => ({}));
jest.mock('@popup/pages/stakes/confirm-step', () => ({}));
jest.mock('@popup/pages/stakes/no-delegations', () => ({}));
jest.mock(
  '@popup/pages/stakes/redelegate-validator-dropdown-input',
  () => ({})
);
jest.mock('@popup/pages/stakes/step', () => ({}));
jest.mock('@popup/pages/stakes/validator-dropdown-input', () => ({}));
jest.mock('@popup/pages/stakes/utils', () => ({
  useConfirmationButtonText: () => '',
  useStakeActionTexts: () => ({}),
  useStakeType: () => ({ stakeType: 'delegate' })
}));
jest.mock('@hooks/use-ledger', () => ({
  useLedger: ({
    beforeLedgerActionCb
  }: {
    beforeLedgerActionCb: () => Promise<void>;
  }) => {
    mockBeforeLedgerAction = beforeLedgerActionCb;

    return { makeSubmitLedgerAction: () => jest.fn() };
  }
}));
jest.mock('@hooks/use-submit-button', () => ({ useSubmitButton: () => ({}) }));
jest.mock('@libs/layout', () => ({
  PopupLayout: () => null,
  VerticalSpaceContainer: () => null,
  FooterButtonsContainer: () => null,
  SpacingSize: {}
}));
jest.mock('@libs/services/balance-service', () => ({
  useFetchWalletBalance: () => ({ accountBalance: {} })
}));
jest.mock('@libs/services/deployer-service', () => ({
  getDateForDeploy: async () => '2026-01-01T00:00:00.000Z'
}));
jest.mock('@libs/ui/components', () => ({ renderLedgerFooter: () => null }));
jest.mock('@libs/ui/forms/stakes-form', () => ({
  useStakesForm: () => ({
    amountForm: { formState: {} },
    validatorForm: { formState: {} },
    newValidatorForm: { formState: {} }
  })
}));
jest.mock('@libs/ui/utils', () => ({
  CSPRtoMotes: () => '0',
  motesToCSPR: () => '0'
}));

describe('StakesPage', () => {
  it('parks a null deploy for a transaction that has no fallback', async () => {
    renderToStaticMarkup(<StakesPage />);

    await mockBeforeLedgerAction();

    expect(dispatchToMainStore).toHaveBeenCalledWith(
      ledgerTransactionChanged(JSON.stringify({ parked: true }))
    );
    expect(dispatchToMainStore).toHaveBeenCalledWith(ledgerDeployChanged(null));
  });
});
