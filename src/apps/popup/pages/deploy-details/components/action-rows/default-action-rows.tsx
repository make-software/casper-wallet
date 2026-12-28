import { formatAddress } from 'casper-wallet-core';
import { Maybe } from 'casper-wallet-core/src/typings/common';
import React from 'react';

import { DeployIcon } from '@src/constants';

import {
  ContractInfoRow,
  SimpleContainer
} from '@popup/pages/deploy-details/components/common';

interface DefaultActionRowsProps {
  title: string;
  contractName: Maybe<string>;
  additionalInfo?: string;
  iconUrl?: string;
  contractPackageHash: string;
  contractLink?: Maybe<string>;
  /** Breaks a long title instead of letting it widen the card, for a title being signed. */
  wrapTitle?: boolean;
}

export const DefaultActionRows = ({
  title,
  contractName,
  additionalInfo,
  iconUrl,
  contractPackageHash,
  contractLink,
  wrapTitle
}: DefaultActionRowsProps) => {
  return (
    <SimpleContainer title={title} wrapTitle={wrapTitle}>
      <ContractInfoRow
        contractPackageHash={contractPackageHash}
        contractName={contractName || formatAddress(contractPackageHash)}
        label="with"
        iconUrl={iconUrl}
        additionalInfo={additionalInfo}
        defaultSvg={DeployIcon.Generic}
        contractLink={contractLink}
      />
    </SimpleContainer>
  );
};
