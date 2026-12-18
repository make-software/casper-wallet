import { ITxSignatureRequestAccountAuthority } from 'casper-wallet-core';
import React from 'react';
import { useTranslation } from 'react-i18next';

import { SwapBanner } from '@popup/pages/swap/components/swap-banner';

import { FlexColumn, SpacingSize } from '@libs/layout/containers';

export interface IAccountAuthorityNotice {
  reason: ITxSignatureRequestAccountAuthority;
  variant: 'warning' | 'info';
  title: string;
  body: string;
}

const NOTICE_COPY: Record<
  ITxSignatureRequestAccountAuthority,
  Pick<IAccountAuthorityNotice, 'variant' | 'title' | 'body'>
> = {
  customPayment: {
    variant: 'warning',
    title: 'Custom payment code',
    body: 'This transaction pays its fee with its own code. That code runs with full control of your account, including its funds and keys. Sign only if you trust this site.'
  },
  callerEntryPoint: {
    variant: 'warning',
    title: 'Contract acts as your account',
    body: 'The contract entry point this transaction calls runs with full control of your account, including its funds and keys. Sign only if you trust this contract.'
  },
  unverifiedEntryPoint: {
    variant: 'warning',
    title: 'Contract call not verified',
    body: 'Casper Wallet couldn’t check whether this contract call runs with full control of your account. Sign only if you trust this contract.'
  },
  upgradableTarget: {
    variant: 'info',
    title: 'Contract can be changed by its owner',
    body: 'The owner of this contract can change what this call does. Sign only if you trust this site.'
  }
};

/** One notice per reason, in core's order. Title and body are English i18n keys. */
export const getAccountAuthorityNotices = (
  reasons: readonly ITxSignatureRequestAccountAuthority[]
): IAccountAuthorityNotice[] =>
  reasons.map(reason => ({ reason, ...NOTICE_COPY[reason] }));

export const AccountAuthorityNotices = ({
  reasons
}: {
  reasons: readonly ITxSignatureRequestAccountAuthority[];
}) => {
  const { t } = useTranslation();

  if (reasons.length === 0) {
    return null;
  }

  return (
    <FlexColumn gap={SpacingSize.Small} style={{ marginTop: '16px' }}>
      {getAccountAuthorityNotices(reasons).map(notice => (
        <SwapBanner
          key={notice.reason}
          variant={notice.variant}
          icon="assets/icons/info.svg"
          title={t(notice.title)}
          body={t(notice.body)}
        />
      ))}
    </FlexColumn>
  );
};
