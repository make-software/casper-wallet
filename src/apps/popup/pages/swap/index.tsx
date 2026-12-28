import React, {
  type JSX,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';

import { HomePageTabName } from '@src/constants';

import { useHomeTab } from '@popup/hooks/use-home-tab';
import { RouterPath, useTypedLocation, useTypedNavigate } from '@popup/router';

import {
  selectAskForReviewAfter,
  selectRatedInStore
} from '@background/redux/rate-app/selectors';
import { selectActiveNetworkSetting } from '@background/redux/settings/selectors';
import { selectIsActiveAccountFromLedger } from '@background/redux/vault/selectors';

import { useLedger } from '@hooks/use-ledger';
import { useSubmitButton } from '@hooks/use-submit-button';

import {
  AlignedFlexRow,
  CenteredFlexRow,
  FooterButtonsContainer,
  HeaderPopup,
  HeaderSubmenuBarNavLink,
  NavLinkTokenBalance,
  ParagraphContainer,
  PopupLayout,
  SpacingSize,
  VerticalSpaceContainer
} from '@libs/layout';
import { useSwapDependencies } from '@libs/services/swap-service';
import {
  Button,
  LedgerEventView,
  Spinner,
  SvgIcon,
  TransferSuccessScreen,
  Typography,
  renderLedgerFooter
} from '@libs/ui/components';

import { ConfirmStep } from './confirm-step';
import { FormStep } from './form-step';
import { ISwapReviewData } from './types';
import { useSwapSubmit } from './use-swap-submit';
import {
  SwapSteps,
  buildSwapProgressRows,
  buildWrapProgressRows,
  getPreviousSwapStep
} from './utils';
import { getReviewMode, swapModeLabels } from './wrap-utils';

const ScrollContainer = styled(VerticalSpaceContainer)<{
  isHidden: boolean;
}>`
  opacity: ${({ isHidden }) => (isHidden ? '0' : '1')};
  height: ${({ isHidden }) => (isHidden ? '0' : '24px')};
  visibility: ${({ isHidden }) => (isHidden ? 'hidden' : 'visible')};
  transition:
    opacity 0.2s ease-in-out,
    height 0.5s ease-in-out;
`;

// The form step stays mounted behind the later steps: unmounting its quote hooks empties the form.
const MountedStepContainer = styled.div<{ isHidden: boolean }>`
  display: ${({ isHidden }) => (isHidden ? 'none' : 'contents')};
`;

const ConfirmButtonContainer = styled(FooterButtonsContainer)<{
  isHidden: boolean;
}>`
  gap: ${({ isHidden }) => (isHidden ? '0' : '16px')};
  transition: gap 0.5s ease-in-out;
`;

export const SwapPage = () => {
  const { t } = useTranslation();
  const navigate = useTypedNavigate();
  const { state } = useTypedLocation();
  const { setActiveHomeTab } = useHomeTab();

  const swapDependencies = useSwapDependencies();
  const swapFromTokenId = state?.swapFromTokenId ?? null;

  const ratedInStore = useSelector(selectRatedInStore);
  const askForReviewAfter = useSelector(selectAskForReviewAfter);
  const isLedgerAccount = useSelector(selectIsActiveAccountFromLedger);
  const activeNetworkSetting = useSelector(selectActiveNetworkSetting);

  const [swapStep, setSwapStep] = useState<SwapSteps>(SwapSteps.Form);
  // The form keeps requoting behind the confirm screen, so only the Review snapshot may drive it.
  const [liveReview, setLiveReview] = useState<ISwapReviewData | null>(null);
  const [review, setReview] = useState<ISwapReviewData | null>(null);
  const [payTokenBalance, setPayTokenBalance] =
    useState<NavLinkTokenBalance | null>(null);

  const visibleStep =
    swapStep === SwapSteps.Confirm && review == null
      ? SwapSteps.Form
      : swapStep;

  const { isSubmitButtonDisable, isAdditionalTextVisible } = useSubmitButton(
    visibleStep === SwapSteps.Confirm
  );

  const {
    submit,
    parkLedgerPayload,
    cancelRun,
    flowState,
    isProcessing,
    isSubmitted,
    isWaitingForPreviousRun
  } = useSwapSubmit({
    review,
    onSubmitted: () => setSwapStep(SwapSteps.Success),
    // A software-key account never emits a `ledger` event.
    onLedgerStep: () => setSwapStep(SwapSteps.ConfirmWithLedger)
  });

  // Mounted unconditionally: it opens the permission window itself when the device needs it.
  const {
    ledgerEventStatusToRender,
    makeSubmitLedgerAction,
    cancelPendingLedgerAction
  } = useLedger({
    ledgerAction: submit,
    // Parking lives here, not in `submit`: with no device connected `submit` never runs at all.
    beforeLedgerActionCb: async () => {
      setSwapStep(SwapSteps.ConfirmWithLedger);
      await parkLedgerPayload();
    }
  });

  // Both halves are needed: a submit waiting for the device is armed before any run exists.
  const cancelSwap = useCallback(() => {
    cancelPendingLedgerAction();
    cancelRun();
  }, [cancelPendingLedgerAction, cancelRun]);

  const ledgerFooterButton = renderLedgerFooter({
    onConnect: makeSubmitLedgerAction,
    event: ledgerEventStatusToRender,
    onErrorCtaPressed: () => {
      cancelSwap();
      setSwapStep(SwapSteps.Confirm);
    }
  });

  const progressRows =
    review == null
      ? []
      : flowState.kind === 'wrap' && review.kind === 'wrap'
        ? buildWrapProgressRows(flowState.state, review.direction, t)
        : flowState.kind === 'swap'
          ? buildSwapProgressRows(flowState.state, t)
          : [];
  const hasStartedSubmission = progressRows.some(row => row.status !== 'idle');

  const labels =
    swapModeLabels[review == null ? 'swap' : getReviewMode(review)];

  // The setting is global, so another surface can change it mid-review; the quote is per network.
  const entryNetworkRef = useRef(activeNetworkSetting);
  useEffect(() => {
    if (entryNetworkRef.current === activeNetworkSetting) {
      return;
    }

    entryNetworkRef.current = activeNetworkSetting;
    cancelSwap();
    setReview(null);
    setSwapStep(SwapSteps.Form);
  }, [activeNetworkSetting, cancelSwap]);

  const goToPreviousStep = () => {
    const previousStep = getPreviousSwapStep(swapStep);

    if (previousStep == null) {
      navigate(-1);
    } else {
      cancelSwap();

      // Dropped so a swap sent despite the cancel cannot show its success over the form.
      if (previousStep === SwapSteps.Form) {
        setReview(null);
      }

      setSwapStep(previousStep);
    }
  };

  const waitingMessage = isWaitingForPreviousRun && (
    <CenteredFlexRow>
      <Typography type="captionRegular">
        <Trans t={t}>Waiting for your previous transaction to finish</Trans>
      </Typography>
    </CenteredFlexRow>
  );

  const formStep = (
    <FormStep
      swapDependencies={swapDependencies}
      swapFromTokenId={swapFromTokenId}
      onReviewChange={setLiveReview}
      onPayTokenBalanceChange={setPayTokenBalance}
    />
  );

  const content: Record<SwapSteps, JSX.Element> = {
    [SwapSteps.Form]: formStep,
    [SwapSteps.Confirm]:
      review != null ? (
        <ConfirmStep
          review={review}
          progressRows={hasStartedSubmission ? progressRows : []}
        />
      ) : (
        <></>
      ),
    // Driven by the hook, not `flowState.ledgerEvent`: a locked device is reported before any
    // flow runner exists.
    [SwapSteps.ConfirmWithLedger]: (
      <>
        {waitingMessage && (
          <ParagraphContainer top={SpacingSize.XL}>
            {waitingMessage}
          </ParagraphContainer>
        )}
        <LedgerEventView event={ledgerEventStatusToRender} />
      </>
    ),
    [SwapSteps.Success]: (
      <TransferSuccessScreen headerText={labels.successTitle} />
    )
  };

  const headerButtons: Record<SwapSteps, JSX.Element> = {
    [SwapSteps.Form]: (
      <HeaderSubmenuBarNavLink
        linkType="back"
        backTypeWithBalance
        tokenBalance={payTokenBalance}
        onClick={goToPreviousStep}
      />
    ),
    [SwapSteps.Confirm]: (
      <HeaderSubmenuBarNavLink linkType="back" onClick={goToPreviousStep} />
    ),
    [SwapSteps.ConfirmWithLedger]: (
      <HeaderSubmenuBarNavLink linkType="back" onClick={goToPreviousStep} />
    ),
    [SwapSteps.Success]: <></>
  };

  const footerButtons: Record<SwapSteps, JSX.Element> = {
    [SwapSteps.Form]: (
      <FooterButtonsContainer>
        <Button
          color="primaryBlue"
          type="button"
          disabled={liveReview == null}
          onClick={() => {
            setReview(liveReview);
            setSwapStep(SwapSteps.Confirm);
          }}
        >
          <Trans t={t}>Review</Trans>
        </Button>
      </FooterButtonsContainer>
    ),
    [SwapSteps.Confirm]: (
      <ConfirmButtonContainer isHidden={!isAdditionalTextVisible}>
        <ScrollContainer isHidden={!isAdditionalTextVisible}>
          <CenteredFlexRow>
            <Typography type="captionRegular">
              <Trans t={t}>Scroll down to check all details</Trans>
            </Typography>
          </CenteredFlexRow>
        </ScrollContainer>
        <Button
          color={isLedgerAccount ? 'primaryRed' : 'primaryBlue'}
          type="button"
          disabled={isSubmitButtonDisable || isProcessing || isSubmitted}
          onClick={isLedgerAccount ? makeSubmitLedgerAction() : submit}
        >
          {isProcessing ? (
            <CenteredFlexRow gap={SpacingSize.Small}>
              <Spinner style={{ marginTop: 0, marginRight: 12 }} />
              <Trans t={t}>{labels.confirmTitle}</Trans>
            </CenteredFlexRow>
          ) : isLedgerAccount ? (
            <AlignedFlexRow gap={SpacingSize.Small}>
              <SvgIcon src="assets/icons/ledger-white.svg" />
              <Trans t={t}>{labels.confirmTitle}</Trans>
            </AlignedFlexRow>
          ) : (
            <Trans t={t}>{labels.confirmTitle}</Trans>
          )}
        </Button>
        {waitingMessage && (
          <VerticalSpaceContainer top={SpacingSize.Medium}>
            {waitingMessage}
          </VerticalSpaceContainer>
        )}
      </ConfirmButtonContainer>
    ),
    [SwapSteps.ConfirmWithLedger]: ledgerFooterButton ? (
      ledgerFooterButton()
    ) : (
      <></>
    ),
    [SwapSteps.Success]: (
      <FooterButtonsContainer>
        <Button
          color="primaryBlue"
          type="button"
          onClick={() => {
            const currentDate = Date.now();

            const shouldAskForReview =
              askForReviewAfter == null || currentDate > askForReviewAfter;

            // Every exit from RateApp is a post-submission exit, and sets no tab itself.
            setActiveHomeTab(HomePageTabName.Activity);

            if (ratedInStore || !shouldAskForReview) {
              navigate(RouterPath.Home);
            } else {
              navigate(RouterPath.RateApp);
            }
          }}
        >
          <Trans t={t}>Done</Trans>
        </Button>
      </FooterButtonsContainer>
    )
  };

  return (
    <PopupLayout
      renderHeader={() => (
        <HeaderPopup
          // Past the form, `review` holds a quote specific to the network that produced it.
          withNetworkSwitcher={visibleStep === SwapSteps.Form}
          withMenu
          withConnectionStatus
          renderSubmenuBarItems={
            visibleStep === SwapSteps.Success
              ? undefined
              : () => headerButtons[visibleStep]
          }
        />
      )}
      renderContent={() => (
        <>
          <MountedStepContainer isHidden={visibleStep !== SwapSteps.Form}>
            {formStep}
          </MountedStepContainer>
          {visibleStep !== SwapSteps.Form && content[visibleStep]}
        </>
      )}
      renderFooter={() => footerButtons[visibleStep]}
    />
  );
};
