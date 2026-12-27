import type {
  IAccountInfo,
  IAssociatedKeyChange,
  ITxSignatureRequestArg,
  ITxSignatureRequestAssociatedKeysAction
} from 'casper-wallet-core';
import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';

import {
  DeployIcon,
  getBlockExplorerAccountUrl,
  getBlockExplorerContractPackageUrl
} from '@src/constants';

import { SimpleContainer } from '@popup/pages/deploy-details/components/common';

import {
  ASSOCIATED_KEYS_STATE_UNKNOWN_NOTE,
  ASSOCIATED_KEYS_WARNING,
  ASSOCIATED_KEY_CHANGE_LABEL,
  formatAssociatedKeyWeight,
  formatAssociatedKeysThreshold,
  getAssociatedKeysTitle,
  isSavedKeyOfAccount,
  putKeyChangeArgsFirst,
  toGenericContractAction
} from '@signature-request/pages/sign-transaction/associated-keys-view';
import { UnknownContractActionRows } from '@signature-request/pages/sign-transaction/unknown-contract-action-rows';

import { selectAllContacts } from '@background/redux/contacts/selectors';
import { selectApiConfigBasedOnActiveNetwork } from '@background/redux/settings/selectors';
import { selectVaultAccounts } from '@background/redux/vault/selectors';

import {
  AlignedFlexRow,
  LeftAlignedFlexColumn,
  SpacingSize
} from '@libs/layout';
import {
  Avatar,
  Hash,
  HashVariant,
  Link,
  RemoteIcon,
  Typography
} from '@libs/ui/components';
import { AccountInfoIcon } from '@libs/ui/components/account-info-icon/account-info-icon';
import { MaybeLink } from '@libs/ui/components/maybe-link/maybe-link';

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

const HashCell = styled.div`
  flex: 1;
  min-width: 0;
`;

const ChangeBadge = styled(Typography)`
  border: 1px solid ${({ theme }) => theme.color.borderPrimary};
  padding: 0 6px;
  border-radius: ${({ theme }) => theme.borderRadius.base}px;
`;

const NameRow = ({ caption, name }: { caption: string; name: string }) => (
  <KeyRow>
    <Typography type="captionRegular" color="contentSecondary">
      {caption}
    </Typography>
    <Typography type="captionRegular" color="contentPrimary" overflowWrap>
      {name}
    </Typography>
  </KeyRow>
);

/**
 * Draws the hash itself rather than through `AccountInfoRow`: a requester picks these
 * bytes, so they are never truncated or replaced by a known contract's name or icon.
 */
const KeyIdentity = ({
  accountKey,
  accountInfo,
  link
}: {
  accountKey: string;
  accountInfo?: IAccountInfo | null;
  link?: string;
}) => {
  const { t } = useTranslation();
  const accounts = useSelector(selectVaultAccounts);
  const contacts = useSelector(selectAllContacts);
  const { casperLiveUrl } = useSelector(selectApiConfigBasedOnActiveNetwork);

  const isThisKey = ({ publicKey }: { publicKey: string }) =>
    isSavedKeyOfAccount(publicKey, accountKey);
  const accountName = accounts.find(isThisKey)?.name;
  const contactName = contacts.find(isThisKey)?.name;

  return (
    <>
      <AlignedFlexRow gap={SpacingSize.Small}>
        {accountInfo?.brandingLogo ? (
          <RemoteIcon src={accountInfo.brandingLogo} size={20} />
        ) : (
          <Avatar publicKey={accountKey} size={20} borderRadius={2} />
        )}
        <HashCell>
          <Link
            color="inherit"
            href={
              link ??
              accountInfo?.explorerLink ??
              getBlockExplorerAccountUrl(casperLiveUrl, accountKey)
            }
            target="_blank"
          >
            <Hash
              value={accountKey}
              variant={HashVariant.CaptionHash}
              color="contentAction"
              withCopyOnSelfClick={false}
            />
          </Link>
        </HashCell>
      </AlignedFlexRow>
      {accountName && (
        <NameRow caption={t('Your account')} name={accountName} />
      )}
      {contactName && <NameRow caption={t('Contact')} name={contactName} />}
      {accountInfo?.name && (
        <NameRow caption={t('Owner name')} name={accountInfo.name} />
      )}
      {accountInfo?.csprName && (
        <NameRow caption={t('CSPR.name')} name={accountInfo.csprName} />
      )}
    </>
  );
};

const AssociatedKeyItem = ({ change }: { change: IAssociatedKeyChange }) => {
  const { t } = useTranslation();
  const changeLabel = ASSOCIATED_KEY_CHANGE_LABEL[change.kind];

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
      <KeyIdentity
        accountKey={change.accountHash}
        accountInfo={change.accountInfo}
      />
      <KeyRow>
        <WeightPill type="captionHash" color="contentPrimary">
          {formatAssociatedKeyWeight(change)}
        </WeightPill>
        {Boolean(changeLabel) && (
          <ChangeBadge type="captionMedium" color="contentPrimary">
            {t(changeLabel)}
          </ChangeBadge>
        )}
      </KeyRow>
    </LeftAlignedFlexColumn>
  );
};

/** Shows keys, hashes and urefs in full: any of them may carry the key being added. */
const renderKeyArg = ({
  type,
  value,
  accountInfo,
  link
}: ITxSignatureRequestArg) => {
  if (typeof value !== 'string') {
    return null;
  }

  if (type === 'accountLink') {
    return (
      <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
        <KeyIdentity accountKey={value} accountInfo={accountInfo} link={link} />
      </LeftAlignedFlexColumn>
    );
  }

  if (type === 'hash' || type === 'uref') {
    return (
      <MaybeLink link={link}>
        <Hash
          value={value}
          variant={HashVariant.CaptionHash}
          color="contentAction"
          withCopyOnSelfClick={!link}
        />
      </MaybeLink>
    );
  }

  return null;
};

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
}

export const AssociatedKeysActionRows = ({
  action
}: AssociatedKeysActionRowsProps) => {
  const { t } = useTranslation();
  const title = getAssociatedKeysTitle(action);
  const { keysUpdate } = action;

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Medium}>
      <WarningBlock>
        <Typography type="captionRegular" color="contentPrimary" overflowWrap>
          {t(ASSOCIATED_KEYS_WARNING)}
        </Typography>
      </WarningBlock>

      {keysUpdate ? (
        <SimpleContainer title={t(title)}>
          <ContractRow action={action} />

          {!keysUpdate.isCurrentStateKnown && (
            <WarningBlock>
              <Typography
                type="captionRegular"
                color="contentPrimary"
                overflowWrap
              >
                {t(ASSOCIATED_KEYS_STATE_UNKNOWN_NOTE)}
              </Typography>
            </WarningBlock>
          )}

          {keysUpdate.keys.length === 0 && (
            <Typography type="captionRegular" color="contentPrimary">
              <Trans t={t}>No keys</Trans>
            </Typography>
          )}

          {keysUpdate.keys.map((key, index) => (
            <AssociatedKeyItem
              key={`${index}-${key.accountHash}`}
              change={key}
            />
          ))}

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
          renderCustomValue={renderKeyArg}
          showInFull
          orderArgs={putKeyChangeArgsFirst}
        />
      )}
    </LeftAlignedFlexColumn>
  );
};
