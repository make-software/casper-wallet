import type {
  ITxSignatureRequestAccountAuthority,
  ITxSignatureRequestAssociatedKeysAction
} from 'casper-wallet-core';
import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';

import { DeployIcon, getBlockExplorerContractPackageUrl } from '@src/constants';

import { SimpleContainer } from '@popup/pages/deploy-details/components/common';

import {
  ASSOCIATED_KEYS_STATE_UNKNOWN_NOTE,
  ASSOCIATED_KEYS_WARNING,
  ASSOCIATED_KEY_CHANGE_LABEL,
  formatAssociatedKeyWeight,
  formatAssociatedKeysThreshold,
  getAssociatedKeyOwnerLabel,
  getAssociatedKeysTitle,
  shouldShowAssociatedKeysWarning,
  toGenericContractAction
} from '@signature-request/pages/sign-transaction/associated-keys-view';
import { UnknownContractActionRows } from '@signature-request/pages/sign-transaction/unknown-contract-action-rows';

import { selectApiConfigBasedOnActiveNetwork } from '@background/redux/settings/selectors';

import {
  AlignedFlexRow,
  LeftAlignedFlexColumn,
  SpacingSize
} from '@libs/layout';
import { Link, Typography } from '@libs/ui/components';
import { AccountInfoIcon } from '@libs/ui/components/account-info-icon/account-info-icon';
import { AccountInfoRow } from '@libs/ui/components/account-info-row/account-info-row';

const WarningBlock = styled.div`
  width: 100%;
  padding: 12px 16px;
  border-radius: ${({ theme }) => theme.borderRadius.base}px;
  background-color: ${({ theme }) => theme.color.backgroundWarning};
`;

const KeyRow = styled(AlignedFlexRow)`
  width: 100%;
  column-gap: 8px;
  row-gap: 4px;
  flex-wrap: wrap;
`;

const WeightPill = styled(Typography)`
  background-color: ${({ theme }) => theme.color.backgroundSecondary};
  padding: 0 6px;
  border-radius: ${({ theme }) => theme.borderRadius.base}px;
`;

const ThresholdRow = ({ label, value }: { label: string; value: string }) => (
  <KeyRow>
    <Typography type="captionRegular" color="contentSecondary">
      {label}
    </Typography>
    <WeightPill type="captionHash" color="contentPrimary">
      {value}
    </WeightPill>
  </KeyRow>
);

const ContractRow = ({
  action
}: {
  action: ITxSignatureRequestAssociatedKeysAction;
}) => {
  const { t } = useTranslation();
  const { casperLiveUrl } = useSelector(selectApiConfigBasedOnActiveNetwork);

  const contractPackageHash =
    action.contractPackageHash ?? action.contractHash ?? '';
  const link = getBlockExplorerContractPackageUrl(
    casperLiveUrl,
    contractPackageHash
  );

  return (
    <AlignedFlexRow gap={SpacingSize.Small}>
      <Typography type="captionRegular" color="contentSecondary">
        <Trans t={t}>with</Trans>
      </Typography>
      <AccountInfoIcon
        publicKey={contractPackageHash}
        size={20}
        accountName={action.contractName}
        iconUrl={DeployIcon.AssociatedKeys}
      />
      <Link
        color="contentAction"
        href={action.contractLink ?? link}
        target="_blank"
      >
        <Typography type="captionRegular">{action.contractName}</Typography>
      </Link>
      <Typography type="captionRegular" color="contentSecondary">
        <Trans t={t}>contract</Trans>
      </Typography>
    </AlignedFlexRow>
  );
};

interface AssociatedKeysActionRowsProps {
  action: ITxSignatureRequestAssociatedKeysAction;
  accountAuthority: readonly ITxSignatureRequestAccountAuthority[];
}

export const AssociatedKeysActionRows = ({
  action,
  accountAuthority
}: AssociatedKeysActionRowsProps) => {
  const { t } = useTranslation();
  const title = getAssociatedKeysTitle(action);
  const { keysUpdate } = action;

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Medium}>
      {shouldShowAssociatedKeysWarning(accountAuthority) && (
        <WarningBlock>
          <Typography type="captionRegular" color="contentPrimary" overflowWrap>
            {t(ASSOCIATED_KEYS_WARNING)}
          </Typography>
        </WarningBlock>
      )}

      {keysUpdate ? (
        <SimpleContainer title={t(title)}>
          <ContractRow action={action} />

          {!keysUpdate.isCurrentStateKnown && (
            <Typography
              type="captionRegular"
              color="contentSecondary"
              overflowWrap
            >
              {t(ASSOCIATED_KEYS_STATE_UNKNOWN_NOTE)}
            </Typography>
          )}

          {keysUpdate.keys.length === 0 && (
            <Typography type="captionRegular" color="contentPrimary">
              <Trans t={t}>No keys</Trans>
            </Typography>
          )}

          {keysUpdate.keys.map((key, index) => {
            const ownerLabel = getAssociatedKeyOwnerLabel(key.accountInfo);
            const changeLabel = ASSOCIATED_KEY_CHANGE_LABEL[key.kind];

            return (
              <KeyRow key={`${index}-${key.accountHash}`}>
                <AccountInfoRow
                  publicKey={key.accountHash}
                  isAccountHash
                  isAction
                  iconSize={20}
                  csprName={null}
                  imgLogo={key.accountInfo?.brandingLogo}
                  accountLink={key.accountInfo?.explorerLink}
                />
                {ownerLabel && (
                  <Typography type="captionRegular" color="contentSecondary">
                    {ownerLabel}
                  </Typography>
                )}
                <WeightPill type="captionHash" color="contentPrimary">
                  {formatAssociatedKeyWeight(key)}
                </WeightPill>
                {Boolean(changeLabel) && (
                  <Typography type="captionRegular" color="contentSecondary">
                    {t(changeLabel)}
                  </Typography>
                )}
              </KeyRow>
            );
          })}

          <ThresholdRow
            label={t('Deployment threshold')}
            value={formatAssociatedKeysThreshold(
              keysUpdate.deploymentThreshold
            )}
          />
          <ThresholdRow
            label={t('Key management threshold')}
            value={formatAssociatedKeysThreshold(
              keysUpdate.keyManagementThreshold
            )}
          />
        </SimpleContainer>
      ) : (
        <UnknownContractActionRows
          title={title}
          action={toGenericContractAction(action)}
        />
      )}
    </LeftAlignedFlexColumn>
  );
};
