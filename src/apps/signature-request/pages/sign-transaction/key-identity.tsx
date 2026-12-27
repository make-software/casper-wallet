import type { AccountKeyType, IAccountInfo } from 'casper-wallet-core';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';

import { getBlockExplorerAccountUrl } from '@src/constants';

import { isSavedKeyOfAccount } from '@signature-request/pages/sign-transaction/associated-keys-view';

import { selectAllContacts } from '@background/redux/contacts/selectors';
import { selectApiConfigBasedOnActiveNetwork } from '@background/redux/settings/selectors';
import { selectVaultAccounts } from '@background/redux/vault/selectors';

import { AlignedFlexRow, SpacingSize } from '@libs/layout';
import {
  Avatar,
  Hash,
  HashVariant,
  Link,
  RemoteIcon,
  Typography
} from '@libs/ui/components';

export const KeyRow = styled(AlignedFlexRow)`
  width: 100%;
  column-gap: 8px;
  row-gap: 4px;
  flex-wrap: wrap;
`;

const HashCell = styled.div`
  flex: 1;
  min-width: 0;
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
 * A contract key is never named or linked as an account, even when its bytes match one.
 */
export const KeyIdentity: React.FC<{
  accountKey: string;
  keyType?: AccountKeyType | null;
  accountInfo?: IAccountInfo | null;
  link?: string;
}> = ({ accountKey, keyType, accountInfo, link }) => {
  const { t } = useTranslation();
  const accounts = useSelector(selectVaultAccounts);
  const contacts = useSelector(selectAllContacts);
  const { casperLiveUrl } = useSelector(selectApiConfigBasedOnActiveNetwork);

  const isContract = keyType === 'contractHash';
  const isThisKey = ({ publicKey }: { publicKey: string }) =>
    !isContract && isSavedKeyOfAccount(publicKey, accountKey);
  const accountName = accounts.find(isThisKey)?.name;
  const contactName = contacts.find(isThisKey)?.name;
  // A `Key::Hash` may be a package or a contract, so no explorer route can be assumed.
  const href = isContract
    ? link
    : (link ??
      accountInfo?.explorerLink ??
      getBlockExplorerAccountUrl(casperLiveUrl, accountKey));
  const hash = (
    <Hash
      value={accountKey}
      variant={HashVariant.CaptionHash}
      color={href ? 'contentAction' : 'contentPrimary'}
      withCopyOnSelfClick={false}
    />
  );

  return (
    <>
      <AlignedFlexRow gap={SpacingSize.Small}>
        {accountInfo?.brandingLogo ? (
          <RemoteIcon src={accountInfo.brandingLogo} size={20} />
        ) : (
          <Avatar publicKey={accountKey} size={20} borderRadius={2} />
        )}
        <HashCell>
          {href ? (
            <Link color="inherit" href={href} target="_blank">
              {hash}
            </Link>
          ) : (
            hash
          )}
        </HashCell>
      </AlignedFlexRow>
      {isContract && (
        <Typography type="captionRegular" color="contentSecondary">
          {t('Contract')}
        </Typography>
      )}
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
