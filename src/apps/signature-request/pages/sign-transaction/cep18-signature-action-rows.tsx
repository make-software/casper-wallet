import {
  type ITxSignatureRequestCep18Action,
  formatAddress
} from 'casper-wallet-core';
import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { DeployIcon } from '@src/constants';

import {
  AmountRow,
  ContractInfoRow,
  SimpleContainer
} from '@popup/pages/deploy-details/components/common';

import { getCep18SignatureRows } from '@signature-request/pages/sign-transaction/cep18-signature-view';
import { KeyIdentity } from '@signature-request/pages/sign-transaction/key-identity';
import type { ISignatureParty } from '@signature-request/pages/sign-transaction/signature-party';
import { SignatureRequestArgs } from '@signature-request/pages/sign-transaction/signature-request-args';

import { LeftAlignedFlexColumn, SpacingSize } from '@libs/layout';
import { Typography } from '@libs/ui/components';

export const Caption = ({ text }: { text: string }) => {
  const { t } = useTranslation();

  return (
    <Typography type="captionRegular" color="contentSecondary">
      <Trans t={t}>{text}</Trans>
    </Typography>
  );
};

export const PartyRow = ({ party }: { party: ISignatureParty }) => (
  <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
    <Caption text={party.label} />
    <KeyIdentity
      accountKey={party.key}
      keyType={party.keyType}
      accountInfo={party.accountInfo}
    />
  </LeftAlignedFlexColumn>
);

export const Cep18SignatureActionRows: React.FC<{
  title: string;
  action: ITxSignatureRequestCep18Action;
}> = ({ title, action }) => {
  const { amountLabel, amount, counterparty, owner, hasOtherArgs } =
    getCep18SignatureRows(action);
  const contractPackageHash =
    action.contractPackageHash ?? action.contractHash ?? '';

  return (
    <SimpleContainer title={title} wrapTitle>
      {amount && (
        <AmountRow
          amount={amount.value}
          symbol={amount.symbol}
          fiatAmount={amount.fiat}
          label={amountLabel}
          wrapAmount
        />
      )}
      <ContractInfoRow
        contractPackageHash={contractPackageHash}
        contractName={action.contractName || formatAddress(contractPackageHash)}
        iconUrl={action.iconUrl}
        defaultSvg={DeployIcon.Cep18Default}
        additionalInfo="token(s)"
        contractLink={action.contractLink}
      />
      {counterparty && <PartyRow party={counterparty} />}
      {owner && <PartyRow party={owner} />}
      {hasOtherArgs && (
        <>
          <Caption text="Other arguments" />
          <SignatureRequestArgs args={action.args} />
        </>
      )}
    </SimpleContainer>
  );
};
