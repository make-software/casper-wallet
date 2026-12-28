import {
  AuctionEntryPointType,
  CSPRMarketEntryPointType,
  IAuctionReservation,
  ITxSignatureRequest,
  NFTEntryPointType,
  isTxSignatureRequestAssociatedKeysAction,
  isTxSignatureRequestAuctionAction,
  isTxSignatureRequestCasperMarketAction,
  isTxSignatureRequestCep18Action,
  isTxSignatureRequestNativeCsprAction,
  isTxSignatureRequestNftAction,
  isTxSignatureRequestUnknownContractAction,
  isTxSignatureRequestWasmAction,
  isTxSignatureRequestWasmProxyAction
} from 'casper-wallet-core';
import React, { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import styled from 'styled-components';

import { DeployActionEntryPointNameMap } from '@src/constants';

import { AuctionActionRows } from '@popup/pages/deploy-details/components/action-rows/auction-action-rows';
import { CsprMarketActionRows } from '@popup/pages/deploy-details/components/action-rows/cspr-market-action-rows';
import { NativeTransferActionRows } from '@popup/pages/deploy-details/components/action-rows/native-transfer-action-rows';
import { NftActionsRows } from '@popup/pages/deploy-details/components/action-rows/nft-actions-rows';
import { SwapBanner } from '@popup/pages/swap/components/swap-banner';

import {
  isMarketPriceHidden,
  shouldShowActionAmount
} from '@signature-request/pages/sign-transaction/action-amount';
import { AssociatedKeysActionRows } from '@signature-request/pages/sign-transaction/associated-keys-action-rows';
import { getAssociatedKeysTitle } from '@signature-request/pages/sign-transaction/associated-keys-view';
import {
  getAuctionEntryPointName,
  getAuctionParties
} from '@signature-request/pages/sign-transaction/auction-parties';
import { getReservationRow } from '@signature-request/pages/sign-transaction/auction-reservations';
import {
  Caption,
  Cep18SignatureActionRows,
  PartyRow
} from '@signature-request/pages/sign-transaction/cep18-signature-action-rows';
import { ClampedText } from '@signature-request/pages/sign-transaction/clamped-text';
import { KeyIdentity } from '@signature-request/pages/sign-transaction/key-identity';
import {
  getNftOwnerParty,
  isNftSentBySigner
} from '@signature-request/pages/sign-transaction/signature-party';
import { SignatureRequestArgs } from '@signature-request/pages/sign-transaction/signature-request-args';
import { UnknownContractActionRows } from '@signature-request/pages/sign-transaction/unknown-contract-action-rows';
import { showInvisibleCharacters } from '@signature-request/pages/sign-transaction/visible-text';

import {
  AlignedSpaceBetweenFlexRow,
  LeftAlignedFlexColumn,
  SpacingSize
} from '@libs/layout';
import { Hash, HashVariant, Tile, Typography } from '@libs/ui/components';

const RowContainer = styled(AlignedSpaceBetweenFlexRow)`
  padding: 16px;
`;

interface SignatureRequestActionProps {
  signatureRequest: ITxSignatureRequest;
}

const Container: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <Tile style={{ marginTop: '16px' }}>
      <RowContainer>{children}</RowContainer>
    </Tile>
  );
};

const ReservationRows = ({
  reservation
}: {
  reservation: IAuctionReservation;
}) => {
  const { delegator, validator, validatorAccountInfo, rate } =
    getReservationRow(reservation);

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
      <Caption text="Delegator" />
      {delegator.isPurse ? (
        <>
          <Caption text="Purse" />
          <Hash value={delegator.key} variant={HashVariant.CaptionHash} />
        </>
      ) : (
        <KeyIdentity
          accountKey={delegator.key}
          accountInfo={delegator.accountInfo}
        />
      )}
      <Caption text="Validator" />
      <KeyIdentity accountKey={validator} accountInfo={validatorAccountInfo} />
      {rate && (
        <>
          <Caption text="Delegation rate" />
          <Typography type="captionHash" color="contentPrimary">
            {rate}
          </Typography>
        </>
      )}
    </LeftAlignedFlexColumn>
  );
};

const getEntryPointTitle = (entryPoint: string) =>
  Object.prototype.hasOwnProperty.call(
    DeployActionEntryPointNameMap,
    entryPoint
  )
    ? DeployActionEntryPointNameMap[entryPoint]
    : showInvisibleCharacters(entryPoint);

const getActionTitle = (signatureRequest: ITxSignatureRequest) => {
  const action = signatureRequest.action;

  if (isTxSignatureRequestNativeCsprAction(action)) {
    return 'Transfer';
  } else if (isTxSignatureRequestAssociatedKeysAction(action)) {
    return getAssociatedKeysTitle(action);
  } else if (isTxSignatureRequestAuctionAction(action)) {
    return getEntryPointTitle(getAuctionEntryPointName(action.entryPoint));
  } else if (
    isTxSignatureRequestCep18Action(action) ||
    isTxSignatureRequestNftAction(action) ||
    isTxSignatureRequestCasperMarketAction(action) ||
    isTxSignatureRequestUnknownContractAction(action) ||
    isTxSignatureRequestWasmProxyAction(action)
  ) {
    return getEntryPointTitle(action.entryPoint);
  } else if (isTxSignatureRequestWasmAction(action)) {
    return 'WASM transaction';
  }

  return '';
};

export const SignatureRequestAction: React.FC<SignatureRequestActionProps> = ({
  signatureRequest
}) => {
  const { t } = useTranslation();
  const title = getActionTitle(signatureRequest);
  const action = signatureRequest.action;

  if (isTxSignatureRequestNativeCsprAction(action)) {
    return (
      <Container>
        <NativeTransferActionRows
          title={title}
          {...action}
          isReceive={false}
          callerAccountInfo={signatureRequest.signingAccountInfo}
          callerPublicKey={signatureRequest.signingKey}
        />
      </Container>
    );
  }

  if (isTxSignatureRequestAuctionAction(action)) {
    return (
      <Container>
        <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
          <AuctionActionRows
            title={title}
            {...action}
            contractPackageHash={
              action.contractPackageHash ?? action.contractHash ?? ''
            }
            entryPoint={
              getAuctionEntryPointName(
                action.entryPoint
              ) as AuctionEntryPointType
            }
            contractLink={action.contractLink}
            isAmountUnknown={!shouldShowActionAmount(action)}
          />
          {getAuctionParties(action).map(party => (
            <LeftAlignedFlexColumn key={party.label} gap={SpacingSize.Tiny}>
              <Caption text={party.label} />
              <KeyIdentity
                accountKey={party.key}
                keyType={party.keyType}
                accountInfo={party.accountInfo}
              />
            </LeftAlignedFlexColumn>
          ))}
          {action.reservations && (
            <>
              <Caption text="Reservations" />
              {action.reservations.map((reservation, index) => (
                <ReservationRows key={index} reservation={reservation} />
              ))}
            </>
          )}
          {Object.keys(action.args).length > 0 && (
            <>
              <Caption text="Other arguments" />
              <SignatureRequestArgs args={action.args} />
            </>
          )}
        </LeftAlignedFlexColumn>
      </Container>
    );
  }

  if (isTxSignatureRequestAssociatedKeysAction(action)) {
    return (
      <Container>
        <AssociatedKeysActionRows action={action} />
      </Container>
    );
  }

  if (isTxSignatureRequestCasperMarketAction(action)) {
    return (
      <>
        {isMarketPriceHidden(action) && (
          <div style={{ marginTop: '16px' }}>
            <SwapBanner
              variant="warning"
              icon="assets/icons/info.svg"
              title={t('Price not shown')}
              body={t(
                'This request may set or pay a price that Casper Wallet can’t show. Sign only if you trust this site.'
              )}
            />
          </div>
        )}
        <Container>
          <CsprMarketActionRows
            title={title}
            {...action}
            entryPoint={action.entryPoint as CSPRMarketEntryPointType}
            contractPackageHash={
              action.contractPackageHash ?? action.contractHash ?? ''
            }
            contractHash={action.contractHash ?? ''}
            contractLink={action.contractLink}
            collectionName={action.collectionName}
            renderTitle={text => (
              <ClampedText type="bodySemiBold" text={text} />
            )}
          />
        </Container>
      </>
    );
  }

  if (isTxSignatureRequestCep18Action(action)) {
    return (
      <Container>
        <Cep18SignatureActionRows title={title} action={action} />
      </Container>
    );
  }

  if (isTxSignatureRequestNftAction(action)) {
    const isSentBySigner = isNftSentBySigner(
      action,
      signatureRequest.signingKey
    );
    const owner = isSentBySigner ? null : getNftOwnerParty(action);

    return (
      <Container>
        <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
          <NftActionsRows
            callerPublicKey={owner?.key ?? signatureRequest.signingKey}
            callerAccountInfo={
              owner ? owner.accountInfo : signatureRequest.signingAccountInfo
            }
            title={title}
            {...action}
            // Core reads the parties and the token whatever the case, and drops them from `args`.
            entryPoint={action.entryPoint.toLowerCase() as NFTEntryPointType}
            contractPackageHash={action.contractPackageHash ?? ''}
            contractHash={action.contractHash ?? ''}
            contractLink={action.contractLink}
            collectionName={action.collectionName}
          />
          {owner && <PartyRow party={owner} />}
          {Object.keys(action.args).length > 0 && (
            <>
              <Caption text="Other arguments" />
              <SignatureRequestArgs args={action.args} />
            </>
          )}
        </LeftAlignedFlexColumn>
      </Container>
    );
  }

  if (
    isTxSignatureRequestUnknownContractAction(action) ||
    isTxSignatureRequestWasmProxyAction(action) ||
    isTxSignatureRequestWasmAction(action)
  ) {
    return (
      <Container>
        <UnknownContractActionRows title={title} action={action} />
      </Container>
    );
  }

  return null;
};
