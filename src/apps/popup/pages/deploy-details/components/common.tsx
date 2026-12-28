import { formatAddress } from 'casper-wallet-core';
import { Maybe } from 'casper-wallet-core/src/typings/common';
import React, { useCallback, useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';

import {
  DeployIcon,
  getBlockExplorerContractPackageUrl,
  getContractNftUrl
} from '@src/constants';
import { isEqualCaseInsensitive } from '@src/utils';

import { selectApiConfigBasedOnActiveNetwork } from '@background/redux/settings/selectors';

import {
  AlignedFlexRow,
  LeftAlignedFlexColumn,
  SpacingSize
} from '@libs/layout';
import { useFetchContractPackage } from '@libs/services/contract-package';
import { Link, Typography } from '@libs/ui/components';
import { AccountInfoIcon } from '@libs/ui/components/account-info-icon/account-info-icon';
import { HashTooltip } from '@libs/ui/components/hash/hash-tooltip';
import { PortalTooltip } from '@libs/ui/components/portal-tooltip/portal-tooltip';

import { ContractIcon } from './contract-icon';

const AlignedFlexRowContainer = styled(AlignedFlexRow)`
  column-gap: 8px;
  flex-wrap: wrap;
`;

const NftIndexContainer = styled.div`
  padding: 0 6px;
  background: ${({ theme }) => theme.color.backgroundSecondary};
  max-width: 296px;
`;

interface ContainerProps {
  title: string;
  children: React.ReactNode;
  /** Breaks a long title instead of letting it widen the card, for a title being signed. */
  wrapTitle?: boolean;
  /** Draws the title in place of the default, for a title that needs its height limited. */
  renderTitle?: (title: string) => React.JSX.Element;
}

export const SimpleContainer = ({
  title,
  children,
  wrapTitle = false,
  renderTitle
}: ContainerProps) => (
  <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
    {renderTitle ? (
      renderTitle(title)
    ) : (
      <Typography
        type="bodySemiBold"
        style={wrapTitle ? { overflowWrap: 'anywhere' } : undefined}
      >
        {title}
      </Typography>
    )}
    {children}
  </LeftAlignedFlexColumn>
);

interface ActionContainerWithAmountProps {
  title: string;
  children: React.ReactNode;
  amount: string;
  fiatAmount: string;
}

export const ContainerWithAmount = ({
  title,
  children,
  amount,
  fiatAmount
}: ActionContainerWithAmountProps) => (
  <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
    <Typography type="bodySemiBold">{title}</Typography>
    <AlignedFlexRow gap={SpacingSize.Small} style={{ maxWidth: '296px' }}>
      <Typography type="bodyHash" ellipsis>
        {amount}
      </Typography>
      <Typography type="bodyHash" color="contentSecondary">
        CSPR
      </Typography>
      <Typography type="body" color="contentSecondary">
        {`(${fiatAmount})`}
      </Typography>
    </AlignedFlexRow>
    {children}
  </LeftAlignedFlexColumn>
);

interface ActionContainerWithLinkProps {
  title: string;
  children: React.ReactNode;
  contractName: string;
  contractIcon: string;
  contractPackageHash: string;
  contractLink?: Maybe<string>;
}

export const ActionContainerWithLink = ({
  title,
  children,
  contractName,
  contractIcon,
  contractPackageHash,
  contractLink
}: ActionContainerWithLinkProps) => {
  const { casperLiveUrl } = useSelector(selectApiConfigBasedOnActiveNetwork);

  const link = getBlockExplorerContractPackageUrl(
    casperLiveUrl,
    contractPackageHash || ''
  );

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
      <AlignedFlexRow gap={SpacingSize.Small}>
        <Typography type="bodySemiBold">{title}</Typography>
        <ContractIcon contractIcon={contractIcon} contractName={contractName} />
        <Link color="contentAction" href={contractLink ?? link} target="_blank">
          <Typography type="captionRegular">{contractName}</Typography>
        </Link>
      </AlignedFlexRow>
      {children}
    </LeftAlignedFlexColumn>
  );
};

interface NftInfoRowProps {
  nftTokenIds: string[];
  nftTokenUrlsMap: Record<string, string | null>;
  label?: string;
  imgLogo?: Maybe<string>;
  contractPackageHash?: string;
  contractHash: string;
  collectionName?: Maybe<string>;
  isApprove?: boolean;
  defaultSvg?: DeployIcon;
  collectionHash: string;
  contractLink?: Maybe<string>;
}

export const NftInfoRow = ({
  nftTokenIds,
  nftTokenUrlsMap,
  imgLogo,
  label,
  contractPackageHash,
  contractHash,
  isApprove,
  defaultSvg,
  collectionHash,
  collectionName,
  contractLink
}: NftInfoRowProps) => {
  const { t } = useTranslation();

  const { csprStudioCep47ContractHash, casperLiveUrl } = useSelector(
    selectApiConfigBasedOnActiveNetwork
  );

  const { contractPackage: collectionContractPackage } =
    useFetchContractPackage(collectionHash);

  const isCsprStudio = useMemo(
    () => isEqualCaseInsensitive(contractHash, csprStudioCep47ContractHash),
    [contractHash, csprStudioCep47ContractHash]
  );
  const hash = useMemo(
    () => (isCsprStudio ? contractHash : contractPackageHash),
    [contractHash, contractPackageHash, isCsprStudio]
  );

  const link = getBlockExplorerContractPackageUrl(casperLiveUrl, hash || '');

  const getCollectionName = useCallback(() => {
    if (isCsprStudio) {
      return 'CSPR.studio';
    }

    return (
      collectionName ??
      collectionContractPackage?.name ??
      formatAddress(collectionHash)
    );
  }, [
    collectionContractPackage?.name,
    collectionHash,
    collectionName,
    isCsprStudio
  ]);

  return (
    <AlignedFlexRowContainer>
      {label && (
        <Typography type="captionRegular" color="contentSecondary">
          <Trans t={t}>{label}</Trans>
        </Typography>
      )}
      {nftTokenIds.length > 1 && (
        <Typography type="captionRegular">
          <Trans t={t}>all</Trans>
        </Typography>
      )}
      <AccountInfoIcon
        publicKey={isCsprStudio ? contractHash : collectionHash || ''}
        accountName={getCollectionName()}
        iconUrl={imgLogo}
        size={20}
        defaultSvg={defaultSvg ?? DeployIcon.NFTDefault}
      />
      <Link color="contentAction" href={contractLink ?? link} target="_blank">
        <Typography type="captionRegular">{getCollectionName()}</Typography>
      </Link>
      <Typography type="captionRegular" color="contentSecondary">
        {isApprove || nftTokenIds.length > 1 ? 'NFT(s)' : 'NFT'}
      </Typography>
      {nftTokenIds.map(id => (
        <NftIndexContainer key={id}>
          <Link
            color="contentAction"
            target="_blank"
            href={
              nftTokenUrlsMap[id] ??
              getContractNftUrl(casperLiveUrl, hash || '', id)
            }
          >
            <Typography
              type="captionRegular"
              color="contentAction"
              ellipsis
              style={{ maxWidth: 264 }}
            >
              {id}
            </Typography>
          </Link>
        </NftIndexContainer>
      ))}
    </AlignedFlexRowContainer>
  );
};

interface AmountRowProps {
  label?: string;
  amount: string;
  symbol: string;
  fiatAmount?: string;
  /** Wraps a long amount in full instead of cutting it, for an amount being signed. */
  wrapAmount?: boolean;
}

export const AmountRow = ({
  label,
  amount,
  symbol,
  fiatAmount,
  wrapAmount = false
}: AmountRowProps) => {
  const { t } = useTranslation();

  return (
    <AlignedFlexRowContainer
      gap={SpacingSize.Small}
      style={{ maxWidth: '296px' }}
    >
      {label && (
        <Typography type="captionRegular" color="contentSecondary">
          <Trans t={t}>{label}</Trans>
        </Typography>
      )}
      <Typography type="bodyHash" ellipsis={!wrapAmount} wordBreak={wrapAmount}>
        {amount}
      </Typography>
      <Typography type="bodyHash" color="contentSecondary">
        {symbol}
      </Typography>
      {fiatAmount && (
        <Typography type="body" color="contentSecondary">
          {`(${fiatAmount})`}
        </Typography>
      )}
    </AlignedFlexRowContainer>
  );
};

interface ContractInfoRowProps {
  contractPackageHash: string;
  contractName: string;
  iconUrl?: Maybe<string>;
  label?: string;
  additionalInfo?: string;
  defaultSvg?: DeployIcon;
  contractLink?: Maybe<string>;
}

export const ContractInfoRow = ({
  contractPackageHash,
  contractName,
  label,
  additionalInfo,
  iconUrl,
  defaultSvg,
  contractLink
}: ContractInfoRowProps) => {
  const { t } = useTranslation();

  const { casperLiveUrl } = useSelector(selectApiConfigBasedOnActiveNetwork);

  const link = getBlockExplorerContractPackageUrl(
    casperLiveUrl,
    contractPackageHash || ''
  );

  return (
    <AlignedFlexRow
      gap={SpacingSize.Small}
      style={{ flexWrap: 'nowrap', overflow: 'hidden', maxWidth: '100%' }}
    >
      {label && (
        <Typography
          type="captionRegular"
          color="contentSecondary"
          style={{ flexShrink: 0 }}
        >
          <Trans t={t}>{label}</Trans>
        </Typography>
      )}
      <div style={{ overflow: 'hidden', minWidth: 0 }}>
        <PortalTooltip
          title={
            <HashTooltip
              hash={contractPackageHash}
              hashLabel={t('Contract package hash')}
              contractName={contractName}
            />
          }
        >
          <AlignedFlexRow
            gap={SpacingSize.Small}
            style={{ flexWrap: 'nowrap' }}
          >
            <AccountInfoIcon
              publicKey={contractPackageHash}
              size={20}
              accountName={contractName}
              iconUrl={iconUrl}
              defaultSvg={defaultSvg}
            />
            <Link
              color="contentAction"
              href={contractLink ?? link}
              target="_blank"
              style={{ display: 'block', overflow: 'hidden', minWidth: 0 }}
            >
              <Typography type="captionRegular" ellipsis>
                {contractName}
              </Typography>
            </Link>
          </AlignedFlexRow>
        </PortalTooltip>
      </div>
      {additionalInfo && (
        <Typography
          type="captionRegular"
          color="contentSecondary"
          style={{ flexShrink: 0 }}
        >
          <Trans t={t}>{additionalInfo}</Trans>
        </Typography>
      )}
    </AlignedFlexRow>
  );
};
