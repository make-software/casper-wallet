import { ITxSignatureRequestArg, formatTokenBalance } from 'casper-wallet-core';
import React, { type JSX, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import styled, { useTheme } from 'styled-components';

import { showInvisibleCharacters } from '@signature-request/pages/sign-transaction/visible-text';

import {
  AlignedFlexRow,
  LeftAlignedFlexColumn,
  SpacingSize
} from '@libs/layout';
import { Hash, HashVariant, Typography } from '@libs/ui/components';
import { AccountInfoRow } from '@libs/ui/components/account-info-row/account-info-row';
import { MaybeLink } from '@libs/ui/components/maybe-link/maybe-link';
import { formatDate } from '@libs/ui/utils';

export const AlignedFlexRowContainer = styled(AlignedFlexRow)`
  column-gap: 8px;
  flex-wrap: nowrap;
`;

export type ArgEntry = [string, ITxSignatureRequestArg];

const maxIndentedLevel = 6;

const ArgName: React.FC<{ name: string; inline?: boolean }> = ({
  name,
  inline = false
}) => (
  <Typography
    type="captionRegular"
    color="contentPrimary"
    style={{
      overflowWrap: 'anywhere',
      minWidth: 0,
      marginRight: inline ? 8 : undefined,
      unicodeBidi: 'isolate'
    }}
  >
    {showInvisibleCharacters(name.toString())}
  </Typography>
);

interface SignatureRequestArgsProps {
  args: Record<string, ITxSignatureRequestArg>;
  /** Replaces the default drawing of an argument value; null keeps the default. */
  renderCustomValue?: (arg: ITxSignatureRequestArg) => JSX.Element | null;
  /** Changes the order of the arguments; the transaction's order is the default. */
  orderArgs?: (args: ArgEntry[]) => ArgEntry[];
}

export const SignatureRequestArgs: React.FC<SignatureRequestArgsProps> = ({
  args,
  renderCustomValue,
  orderArgs
}) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const renderArg = useCallback(
    (
      [key, value]: ArgEntry,
      level: number,
      isWrapped = false
    ): JSX.Element | null => {
      const renderValue = () => {
        const customValue = renderCustomValue?.(value);

        if (customValue) {
          return (
            <>
              {Boolean(key) && key !== '-' && <ArgName name={key} />}
              {customValue}
            </>
          );
        }

        switch (value.type) {
          case 'accountLink':
          case 'uref':
          case 'hash':
          case 'number':
          case 'timestamp':
          case 'string':
            return (
              <AlignedFlexRowContainer
                gap={SpacingSize.Small}
                style={{ flexWrap: 'wrap' }}
              >
                {value.type === 'number' && (
                  <>
                    {Boolean(key) && <ArgName name={key} />}
                    <Typography
                      type={'captionHash'}
                      color={'contentPrimary'}
                      style={{
                        backgroundColor: theme.color.backgroundSecondary,
                        padding: '0 6px',
                        borderRadius: theme.borderRadius.base,
                        wordBreak: 'break-all'
                      }}
                    >
                      {formatTokenBalance(value.value.toString(), 0, 0)}
                    </Typography>
                  </>
                )}

                {value.type === 'accountLink' && (
                  <>
                    {Boolean(key) && <ArgName name={key} />}
                    <AccountInfoRow
                      publicKey={value.value.toString()}
                      isAction
                      iconSize={20}
                      csprName={value.accountInfo?.csprName}
                      imgLogo={value.accountInfo?.brandingLogo}
                      accountName={value.accountInfo?.name}
                      accountLink={value.link}
                    />
                  </>
                )}
                {value.type === 'uref' && (
                  <>
                    {Boolean(key) && <ArgName name={key} />}
                    <MaybeLink link={value.link}>
                      <Hash
                        value={value.value.toString()}
                        variant={HashVariant.CaptionHash}
                        label={'Uref'}
                        truncated
                        truncatedSize={'medium'}
                        color={'contentAction'}
                        withCopyOnSelfClick={!value.link}
                      />
                    </MaybeLink>
                  </>
                )}
                {value.type === 'hash' && (
                  <>
                    {Boolean(key) && <ArgName name={key} />}
                    <MaybeLink link={value.link}>
                      <Hash
                        value={value.value.toString()}
                        variant={HashVariant.CaptionHash}
                        label={t('Hash')}
                        truncated
                        truncatedSize={'base'}
                        color={'contentAction'}
                        withCopyOnSelfClick={!value.link}
                      />
                    </MaybeLink>
                  </>
                )}
                {value.type === 'string' && (
                  <span style={{ wordBreak: 'break-word' }}>
                    {Boolean(key) && <ArgName name={key} inline />}
                    <Typography
                      type={'captionHash'}
                      color={'contentPrimary'}
                      style={{ unicodeBidi: 'isolate' }}
                    >
                      {showInvisibleCharacters(value.value.toString())}
                    </Typography>
                  </span>
                )}
                {value.type === 'timestamp' && (
                  <span style={{ wordBreak: 'break-word' }}>
                    {Boolean(key) && <ArgName name={key} inline />}
                    <Typography
                      type={'captionHash'}
                      color={'contentPrimary'}
                      style={{ unicodeBidi: 'isolate' }}
                    >
                      {formatDate(value.value.toString())}
                    </Typography>
                  </span>
                )}
              </AlignedFlexRowContainer>
            );

          case 'list': {
            if (!Array.isArray(value.value)) {
              return null;
            }

            return (
              <>
                {Boolean(key) && key !== '-' && <ArgName name={key} inline />}
                {...value.value
                  .map(arg => renderArg(['-', arg], level + 1))
                  .flat()}
              </>
            );
          }
          case 'map':
            if (Array.isArray(value.value) || typeof value.value !== 'object') {
              return null;
            }

            return (
              <>
                {Boolean(key) && key !== '-' && <ArgName name={key} inline />}
                {...Object.entries(value.value)
                  .map(entry => renderArg(entry, level + 1))
                  .flat()}
              </>
            );
          case 'singleInner':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return renderArg([key, value.value[0]], level, true);
          case 'resultOk':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return renderArg([key + ' (success)', value.value[0]], level, true);
          case 'resultErr':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return renderArg([key + ' (failure)', value.value[0]], level, true);
          case 'tuple':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return (
              <>
                {Boolean(key) && key !== '-' && <ArgName name={key} inline />}
                {...value.value
                  .map(arg => renderArg(['-', arg], level + 1))
                  .flat()}
              </>
            );
          default:
            return null;
        }
      };

      // An Option or Result is indented once, by the column around it.
      const isIndented = !isWrapped && level > 0 && level <= maxIndentedLevel;

      return (
        <LeftAlignedFlexColumn
          gap={SpacingSize.Small}
          style={{ marginLeft: isIndented ? 16 : 0, minHeight: 24 }}
        >
          {renderValue()}
        </LeftAlignedFlexColumn>
      );
    },
    [
      renderCustomValue,
      t,
      theme.borderRadius.base,
      theme.color.backgroundSecondary
    ]
  );

  const entries = Object.entries(args);

  if (!entries.length) {
    return null;
  }

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Small}>
      {...(orderArgs?.(entries) ?? entries).map(entry => renderArg(entry, 0))}
    </LeftAlignedFlexColumn>
  );
};
