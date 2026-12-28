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
  /** Draws the title in place of the default, for a title that needs its height limited. */
  renderTitle?: (title: string) => React.JSX.Element;
}

export const DefaultActionRows = ({
  title,
  contractName,
  additionalInfo,
  iconUrl,
  contractPackageHash,
  contractLink,
  renderTitle
}: DefaultActionRowsProps) => {
  return (
    <SimpleContainer title={title} renderTitle={renderTitle}>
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
