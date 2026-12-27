import { ITxSignatureRequestArg, formatTokenBalance } from 'casper-wallet-core';
import React, { type JSX, useCallback } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import styled, { useTheme } from 'styled-components';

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

interface SignatureRequestArgsProps {
  args: Record<string, ITxSignatureRequestArg>;
  /** Replaces the default drawing of an argument value; null keeps the default. */
  renderCustomValue?: (arg: ITxSignatureRequestArg) => JSX.Element | null;
  /** Wraps long rows and stops indenting deeply nested values. */
  showInFull?: boolean;
  /** Changes the order of the arguments; the transaction's order is the default. */
  orderArgs?: (args: ArgEntry[]) => ArgEntry[];
}

export const SignatureRequestArgs: React.FC<SignatureRequestArgsProps> = ({
  args,
  renderCustomValue,
  showInFull = false,
  orderArgs
}) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const renderArg = useCallback(
    ([key, value]: ArgEntry, level: number): JSX.Element | null => {
      const renderValue = () => {
        const customValue = renderCustomValue?.(value);

        if (customValue) {
          return (
            <>
              {Boolean(key) && key !== '-' && (
                <Typography type="captionRegular" color="contentPrimary">
                  <Trans t={t}>{key.toString()}</Trans>
                </Typography>
              )}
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
                style={showInFull ? { flexWrap: 'wrap' } : undefined}
              >
                {value.type === 'number' && (
                  <>
                    {Boolean(key) && (
                      <Typography type="captionRegular" color="contentPrimary">
                        <Trans t={t}>{key.toString()}</Trans>
                      </Typography>
                    )}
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
                      <Trans t={t}>
                        {formatTokenBalance(value.value.toString(), 0, 0)}
                      </Trans>
                    </Typography>
                  </>
                )}

                {value.type === 'accountLink' && (
                  <>
                    {Boolean(key) && (
                      <Typography type="captionRegular" color="contentPrimary">
                        <Trans t={t}>{key.toString()}</Trans>
                      </Typography>
                    )}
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
                    {Boolean(key) && (
                      <Typography type="captionRegular" color="contentPrimary">
                        <Trans t={t}>{key.toString()}</Trans>
                      </Typography>
                    )}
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
                    {Boolean(key) && (
                      <Typography type="captionRegular" color="contentPrimary">
                        <Trans t={t}>{key.toString()}</Trans>
                      </Typography>
                    )}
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
                    {Boolean(key) && (
                      <Typography
                        type="captionRegular"
                        color="contentPrimary"
                        style={{ marginRight: 8 }}
                      >
                        <Trans t={t}>{key.toString()}</Trans>
                      </Typography>
                    )}
                    <Typography type={'captionHash'} color={'contentPrimary'}>
                      <Trans t={t}>{value.value.toString()}</Trans>
                    </Typography>
                  </span>
                )}
                {value.type === 'timestamp' && (
                  <span style={{ wordBreak: 'break-word' }}>
                    {Boolean(key) && (
                      <Typography
                        type="captionRegular"
                        color="contentPrimary"
                        style={{ marginRight: 8 }}
                      >
                        <Trans t={t}>{key.toString()}</Trans>
                      </Typography>
                    )}
                    <Typography type={'captionHash'} color={'contentPrimary'}>
                      <Trans t={t}>{formatDate(value.value.toString())}</Trans>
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
                {Boolean(key) && key !== '-' && (
                  <Typography
                    type="captionRegular"
                    color="contentPrimary"
                    style={{ marginRight: 8 }}
                  >
                    <Trans t={t}>{key.toString()}</Trans>
                  </Typography>
                )}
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
                {Boolean(key) && key !== '-' && (
                  <Typography
                    type="captionRegular"
                    color="contentPrimary"
                    style={{ marginRight: 8 }}
                  >
                    <Trans t={t}>{key.toString()}</Trans>
                  </Typography>
                )}
                {...Object.entries(value.value)
                  .map(entry => renderArg(entry, level + 1))
                  .flat()}
              </>
            );
          case 'singleInner':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return renderArg([key, value.value[0]], level);
          case 'resultOk':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return renderArg([key + ' (success)', value.value[0]], level);
          case 'resultErr':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return renderArg([key + ' (failure)', value.value[0]], level);
          case 'tuple':
            if (!Array.isArray(value.value)) {
              return null;
            }

            return (
              <>
                {Boolean(key) && key !== '-' && (
                  <Typography
                    type="captionRegular"
                    color="contentPrimary"
                    style={{ marginRight: 8 }}
                  >
                    <Trans t={t}>{key.toString()}</Trans>
                  </Typography>
                )}
                {...value.value
                  .map(arg => renderArg(['-', arg], level + 1))
                  .flat()}
              </>
            );
          default:
            return null;
        }
      };

      const isIndented =
        level > 0 && (!showInFull || level <= maxIndentedLevel);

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
      showInFull,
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
