import { createLedgerSubmitResume } from 'casper-wallet-core';
import React, { ReactElement, ReactNode, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { HeaderPopup } from '@libs/layout';
import { Button } from '@libs/ui/components';

import { SwapPage } from '.';
import { FormStep } from './form-step';
import { ISwapReviewData } from './types';

let mockIsSubmitted: boolean;
let mockIsLedgerAccount: boolean;
const mockCancelRun = jest.fn();
const mockSubmit = jest.fn();
const mockSubmitResume = createLedgerSubmitResume();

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
  selectActiveNetworkSetting: () => 'Testnet'
}));
jest.mock('@background/redux/vault/selectors', () => ({
  selectIsActiveAccountFromLedger: () => mockIsLedgerAccount
}));
jest.mock('@popup/hooks/use-home-tab', () => ({ useHomeTab: () => ({}) }));
jest.mock('@popup/router', () => ({
  RouterPath: {},
  useTypedLocation: () => ({}),
  useTypedNavigate: () => jest.fn()
}));
jest.mock('@hooks/use-ledger', () => ({
  // A press with the device away: the page shows the Ledger step and the submit stays armed.
  useLedger: ({
    beforeLedgerActionCb
  }: {
    beforeLedgerActionCb: () => Promise<void>;
  }) => ({
    makeSubmitLedgerAction: () => () => {
      void beforeLedgerActionCb();
      mockSubmitResume.awaitingConnect();
    },
    cancelPendingLedgerAction: () => mockSubmitResume.dropped()
  })
}));
jest.mock('@hooks/use-submit-button', () => ({
  useSubmitButton: () => ({ isSubmitButtonDisable: false })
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
jest.mock('@libs/services/swap-service', () => ({
  useSwapDependencies: () => ({})
}));
jest.mock('@libs/ui/components', () => ({
  Button: () => null,
  LedgerEventView: () => null,
  Spinner: () => null,
  SvgIcon: () => null,
  TransferSuccessScreen: () => null,
  Typography: () => null,
  renderLedgerFooter: () => null
}));
jest.mock('./confirm-step', () => ({ ConfirmStep: () => null }));
jest.mock('./form-step', () => ({ FormStep: () => null }));
jest.mock('./use-swap-submit', () => ({
  useSwapSubmit: () => ({
    submit: mockSubmit,
    parkLedgerPayload: async () => undefined,
    cancelRun: mockCancelRun,
    flowState: { kind: 'swap', state: {} },
    isProcessing: false,
    isSubmitted: mockIsSubmitted
  })
}));
jest.mock('./utils', () => ({
  ...jest.requireActual('./utils'),
  buildSwapProgressRows: () => []
}));

const review = { kind: 'swap', trade: {} } as ISwapReviewData;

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

/** Walks the page from the form to the confirm step and returns the confirm CTA's props. */
const renderConfirmButton = (): { disabled: boolean } => {
  let pass = 0;
  let confirmButton: { disabled: boolean } | undefined;

  // The page runs as part of Driver, so its handlers may set state while Driver renders.
  const Driver = () => {
    const page = SwapPage();
    const button = () => findElement(page.props.renderFooter(), Button).props;

    pass += 1;

    if (pass === 1) {
      findElement(page.props.renderContent(), FormStep).props.onReviewChange(
        review
      );
    } else if (pass === 2) {
      button().onClick();
    } else {
      confirmButton = button();
    }

    return null;
  };

  renderToStaticMarkup(<Driver />);

  return confirmButton!;
};

describe('SwapPage confirm button', () => {
  beforeEach(() => {
    mockIsLedgerAccount = false;
  });

  it('is enabled for a review that was not submitted', () => {
    mockIsSubmitted = false;

    expect(renderConfirmButton().disabled).toBe(false);
  });

  it('is disabled once the review was submitted', () => {
    mockIsSubmitted = true;

    expect(renderConfirmButton().disabled).toBe(true);
  });
});

/** Presses the footer buttons in turn, then Back, and returns the page that follows. */
const renderAfterBack = (
  footerPresses: number
): ReturnType<typeof SwapPage> => {
  let pass = 0;
  let pageAfterBack: ReturnType<typeof SwapPage> | undefined;

  const Driver = () => {
    const page = SwapPage();

    pass += 1;

    if (pass === 1) {
      findElement(page.props.renderContent(), FormStep).props.onReviewChange(
        review
      );
    } else if (pass <= footerPresses + 1) {
      findElement(page.props.renderFooter(), Button).props.onClick();
    } else if (pass === footerPresses + 2) {
      findElement(page.props.renderHeader(), HeaderPopup)
        .props.renderSubmenuBarItems()
        .props.onClick();
    } else {
      pageAfterBack = page;
    }

    return null;
  };

  renderToStaticMarkup(<Driver />);

  return pageAfterBack!;
};

const isNetworkSwitcherShown = (page: ReturnType<typeof SwapPage>): boolean =>
  findElement(page.props.renderHeader(), HeaderPopup).props.withNetworkSwitcher;

describe('SwapPage Back', () => {
  beforeEach(() => {
    mockIsSubmitted = false;
    mockCancelRun.mockClear();
    mockSubmit.mockClear();
    mockSubmitResume.dropped();
  });

  it('cancels the run on the Confirm step and returns to the form', () => {
    mockIsLedgerAccount = false;

    const page = renderAfterBack(1);

    expect(mockCancelRun).toHaveBeenCalledTimes(1);
    expect(isNetworkSwitcherShown(page)).toBe(true);
  });

  it('leaves nothing to submit when a locked Ledger is unlocked after Back', () => {
    mockIsLedgerAccount = true;

    const page = renderAfterBack(2);

    expect(mockCancelRun).toHaveBeenCalledTimes(1);
    // What the Ledger hook checks when the device comes back.
    expect(mockSubmitResume.shouldResume()).toBe(false);
    expect(mockSubmit).not.toHaveBeenCalled();
    expect(isNetworkSwitcherShown(page)).toBe(false);
  });
});
