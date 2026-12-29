import { createLedgerSubmitResume } from 'casper-wallet-core';
import React, {
  EffectCallback,
  ReactElement,
  ReactNode,
  isValidElement
} from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Trans } from 'react-i18next';

import { HeaderPopup } from '@libs/layout';
import { Button } from '@libs/ui/components';

import { SwapPage } from '.';
import { FormStep } from './form-step';
import { ISwapReviewData } from './types';

let mockIsSubmitted: boolean;
let mockIsWaitingForPreviousRun = false;
let mockUnlockLedger: () => void;
let mockIsLedgerAccount: boolean;
const mockCancelRun = jest.fn();
const mockSubmit = jest.fn();
const mockSubmitResume = createLedgerSubmitResume();
const mockEffects: EffectCallback[] = [];
let mockNetwork = 'Testnet';
let mockOnLedgerErrorCta: () => void;

// The server renderer runs no effects; collecting them lets a test run the page's own.
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useEffect: (effect: EffectCallback) => {
    mockEffects.push(effect);
  }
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
  selectActiveNetworkSetting: () => mockNetwork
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
    ledgerAction,
    beforeLedgerActionCb
  }: {
    ledgerAction: () => Promise<void>;
    beforeLedgerActionCb: () => Promise<void>;
  }) => {
    // The device coming back: an armed submit runs.
    mockUnlockLedger = () => {
      if (mockSubmitResume.shouldResume()) {
        void ledgerAction();
      }
    };

    return {
      makeSubmitLedgerAction: () => () => {
        void beforeLedgerActionCb();
        mockSubmitResume.awaitingConnect();
      },
      cancelPendingLedgerAction: () => mockSubmitResume.dropped()
    };
  }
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
  ParagraphContainer: () => null,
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
  renderLedgerFooter: (params: { onErrorCtaPressed: () => void }) => {
    mockOnLedgerErrorCta = params.onErrorCtaPressed;

    return null;
  }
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
    isSubmitted: mockIsSubmitted,
    isWaitingForPreviousRun: mockIsWaitingForPreviousRun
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

type Page = ReturnType<typeof SwapPage>;

const pressFooterButton = (page: Page) =>
  findElement(page.props.renderFooter(), Button).props.onClick();

/**
 * Takes a review, runs one step per render pass and returns the page that follows.
 * Every step has to set state, or there is no next pass.
 */
const renderAfter = (steps: ((page: Page) => void)[]): Page => {
  const allSteps = [
    (page: Page) =>
      findElement(page.props.renderContent(), FormStep).props.onReviewChange(
        review
      ),
    ...steps
  ];
  let pass = 0;
  let lastPage: Page | undefined;

  const Driver = () => {
    const page = SwapPage();
    const step = allSteps[pass];

    pass += 1;

    if (step == null) {
      lastPage = page;
    } else {
      step(page);
    }

    return null;
  };

  renderToStaticMarkup(<Driver />);

  return lastPage!;
};

/** Presses the footer buttons in turn, then Back, and returns the page that follows. */
const renderAfterBack = (footerPresses: number): Page =>
  renderAfter([
    ...Array(footerPresses).fill(pressFooterButton),
    page =>
      findElement(page.props.renderHeader(), HeaderPopup)
        .props.renderSubmenuBarItems()
        .props.onClick()
  ]);

const isNetworkSwitcherShown = (page: Page): boolean =>
  findElement(page.props.renderHeader(), HeaderPopup).props.withNetworkSwitcher;

describe('SwapPage leaving a step', () => {
  beforeEach(() => {
    mockIsSubmitted = false;
    mockCancelRun.mockClear();
    mockSubmit.mockClear();
    mockSubmitResume.dropped();
    mockNetwork = 'Testnet';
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
    mockUnlockLedger();
    expect(mockSubmit).not.toHaveBeenCalled();
    expect(mockSubmitResume.shouldResume()).toBe(false);
    expect(isNetworkSwitcherShown(page)).toBe(false);
  });

  it('cancels the run and the armed submit when the network changes', () => {
    mockIsLedgerAccount = true;

    const page = renderAfter([
      pressFooterButton,
      // Confirm, with the setting changed elsewhere before the next render.
      current => {
        pressFooterButton(current);
        mockNetwork = 'Mainnet';
      },
      () => mockEffects.at(-1)!()
    ]);

    expect(mockCancelRun).toHaveBeenCalledTimes(1);
    expect(mockSubmitResume.shouldResume()).toBe(false);
    expect(isNetworkSwitcherShown(page)).toBe(true);
  });

  it('cancels the run and the armed submit from the Ledger footer', () => {
    mockIsLedgerAccount = true;

    const page = renderAfter([
      pressFooterButton,
      pressFooterButton,
      () => mockOnLedgerErrorCta()
    ]);

    expect(mockCancelRun).toHaveBeenCalledTimes(1);
    expect(mockSubmitResume.shouldResume()).toBe(false);
    // Back on Confirm: its footer has the CTA again, and the form is not shown.
    expect(findElement(page.props.renderFooter(), Button)).toBeDefined();
    expect(isNetworkSwitcherShown(page)).toBe(false);
  });
});

const WAITING_MESSAGE = 'Waiting for your previous transaction to finish';

const hasWaitingMessage = (node: ReactNode): boolean => {
  if (Array.isArray(node)) {
    return node.some(hasWaitingMessage);
  }

  if (!isValidElement<{ children?: ReactNode }>(node)) {
    return false;
  }

  return (
    (node.type === Trans && node.props.children === WAITING_MESSAGE) ||
    hasWaitingMessage(node.props.children)
  );
};

const isWaitingMessageShown = (page: Page): boolean =>
  hasWaitingMessage(page.props.renderContent()) ||
  hasWaitingMessage(page.props.renderFooter());

describe('SwapPage while a previous transaction is finishing', () => {
  beforeEach(() => {
    mockIsSubmitted = false;
    mockSubmitResume.dropped();
  });

  afterEach(() => {
    mockIsWaitingForPreviousRun = false;
  });

  it.each([
    ['Confirm', 1],
    ['Ledger', 2]
  ])('says so on the %s step', (_, footerPresses) => {
    mockIsLedgerAccount = footerPresses === 2;
    const presses = Array(footerPresses).fill(pressFooterButton);

    mockIsWaitingForPreviousRun = false;
    expect(isWaitingMessageShown(renderAfter(presses))).toBe(false);

    // The software-key Confirm press calls the mocked submit, which sets no state.
    mockIsWaitingForPreviousRun = true;
    expect(isWaitingMessageShown(renderAfter(presses))).toBe(true);
  });
});
