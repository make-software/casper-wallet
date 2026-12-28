import {
  ITxSignatureRequestArg,
  ITxSignatureRequestUnknownContractAction,
  ITxSignatureRequestWasmAction,
  ITxSignatureRequestWasmProxyAction,
  isTxSignatureRequestUnknownContractAction,
  isTxSignatureRequestWasmAction,
  isTxSignatureRequestWasmProxyAction
} from 'casper-wallet-core';
import React, { type JSX, useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { DeployIcon } from '@src/constants';

import { SimpleContainer } from '@popup/pages/deploy-details/components/common';

import {
  getAttachedValueText,
  getBurnRows,
  getSpendingLimitText
} from '@signature-request/pages/sign-transaction/cspr-amount-text';
import {
  AlignedFlexRowContainer,
  ArgEntry,
  SignatureRequestArgs
} from '@signature-request/pages/sign-transaction/signature-request-args';
import { showInvisibleCharacters } from '@signature-request/pages/sign-transaction/visible-text';

import {
  AlignedFlexRow,
  LeftAlignedFlexColumn,
  SpacingSize
} from '@libs/layout';
import { Hash, HashVariant, SvgIcon, Typography } from '@libs/ui/components';
import { AccountInfoIcon } from '@libs/ui/components/account-info-icon/account-info-icon';
import { MaybeLink } from '@libs/ui/components/maybe-link/maybe-link';
import { PortalTooltip } from '@libs/ui/components/portal-tooltip/portal-tooltip';

interface UnknownContractActionRowsProps {
  title: string;
  action:
    | ITxSignatureRequestUnknownContractAction
    | ITxSignatureRequestWasmProxyAction
    | ITxSignatureRequestWasmAction;
  /** Replaces the default drawing of an argument value; null keeps the default. */
  renderCustomValue?: (arg: ITxSignatureRequestArg) => JSX.Element | null;
  /** Never collapses the arguments, shows the contract in full and wraps long text. */
  showInFull?: boolean;
  /** Changes the order of the arguments; the transaction's order is the default. */
  orderArgs?: (args: ArgEntry[]) => ArgEntry[];
}

const collapsedHeight = 116;

const BURN_ARGS = ['amount', 'source'];

const putBurnArgsFirst = (args: ArgEntry[]): ArgEntry[] => [
  ...BURN_ARGS.flatMap(name => args.filter(([key]) => key === name)),
  ...args.filter(([key]) => !BURN_ARGS.includes(key))
];

const renderUrefInFull = ({ type, value, link }: ITxSignatureRequestArg) =>
  type === 'uref' && typeof value === 'string' ? (
    <MaybeLink link={link}>
      <Hash
        value={value}
        variant={HashVariant.CaptionHash}
        label={'Uref'}
        color="contentPrimary"
        withCopyOnSelfClick={!link}
      />
    </MaybeLink>
  ) : null;

export const UnknownContractActionRows = ({
  title,
  action,
  renderCustomValue,
  showInFull = false,
  orderArgs
}: UnknownContractActionRowsProps) => {
  const { t } = useTranslation();
  const contentRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    if (contentRef.current && action.type) {
      setOverflowing(contentRef.current.scrollHeight > collapsedHeight);
    }
  }, [action.type]);

  const burnRows = isTxSignatureRequestUnknownContractAction(action)
    ? getBurnRows(action.burn, t)
    : null;
  const attachedValueText = isTxSignatureRequestWasmProxyAction(action)
    ? getAttachedValueText(action)
    : null;
  // Core gives no summary for a Burn with unexpected arguments, so the raw ones must stay visible.
  const isUnsummarizedBurn =
    isTxSignatureRequestUnknownContractAction(action) &&
    action.nativeEntryPoint === 'Burn' &&
    !action.burn;
  const inFull = showInFull || isUnsummarizedBurn;
  const contractName =
    'contractName' in action
      ? showInvisibleCharacters(action.contractName ?? '')
      : '';

  return (
    <LeftAlignedFlexColumn gap={SpacingSize.Small}>
      {isTxSignatureRequestWasmAction(action) && (
        <AlignedFlexRowContainer gap={SpacingSize.Small}>
          <Typography type="captionRegular" color="contentSecondary">
            <Trans t={t}>Can spend up to</Trans>
          </Typography>
          <Typography type="captionHash" color="contentPrimary">
            {getSpendingLimitText(action.spendingLimit, t)}
          </Typography>
        </AlignedFlexRowContainer>
      )}
      {attachedValueText && (
        <AlignedFlexRowContainer gap={SpacingSize.Small}>
          <Typography type="captionRegular" color="contentSecondary">
            <Trans t={t}>Attaches</Trans>
          </Typography>
          <Typography type="captionHash" color="contentPrimary">
            {attachedValueText}
          </Typography>
        </AlignedFlexRowContainer>
      )}
      {burnRows && (
        <LeftAlignedFlexColumn gap={SpacingSize.Small}>
          <AlignedFlexRowContainer gap={SpacingSize.Small}>
            <Typography type="captionRegular" color="contentSecondary">
              <Trans t={t}>Burns</Trans>
            </Typography>
            <Typography type="captionHash" color="contentPrimary">
              {burnRows.amount}
            </Typography>
          </AlignedFlexRowContainer>
          {burnRows.source && (
            <Typography type="captionRegular" color="contentSecondary">
              {burnRows.source}
            </Typography>
          )}
          {burnRows.sourcePurse && (
            <Hash
              value={burnRows.sourcePurse}
              variant={HashVariant.CaptionHash}
              label={'Uref'}
              color="contentPrimary"
            />
          )}
        </LeftAlignedFlexColumn>
      )}
      {isUnsummarizedBurn && (
        <Typography type="captionRegular" color="contentPrimary">
          <Trans t={t}>
            This transaction burns CSPR. The amount could not be summarized,
            check the arguments below: amount is in motes (1 CSPR =
            1,000,000,000 motes).
          </Trans>
        </Typography>
      )}
      <div style={{ wordBreak: inFull ? 'break-word' : undefined }}>
        {action.type === 'WASM_PROXY' && (
          <AlignedFlexRow gap={SpacingSize.Small}>
            <Typography type="bodySemiBold" color="contentPrimary">
              <Trans t={t}>WASM transaction</Trans>
            </Typography>
            <PortalTooltip
              title={
                <Typography
                  type="captionRegular"
                  overflowWrap
                  color="contentPrimary"
                >
                  <Trans t={t}>
                    This WASM transaction runs code from the smart contract
                    shown below. However, Casper Wallet can’t check what the
                    code inside the WASM actually does.
                  </Trans>
                </Typography>
              }
            >
              <SvgIcon
                src="assets/icons/info.svg"
                size={16}
                color={'contentAction'}
              />
            </PortalTooltip>
          </AlignedFlexRow>
        )}
        <SimpleContainer title={title} wrapTitle>
          {(isTxSignatureRequestUnknownContractAction(action) ||
            isTxSignatureRequestWasmProxyAction(action)) && (
            <AlignedFlexRowContainer
              gap={SpacingSize.Small}
              style={inFull ? { flexWrap: 'wrap' } : undefined}
            >
              <Typography type="captionRegular" color="contentSecondary">
                <Trans t={t}>with</Trans>
              </Typography>
              <AccountInfoIcon
                publicKey={
                  action.contractPackageHash ?? action.contractHash ?? ''
                }
                size={20}
                accountName={contractName}
                iconUrl={action.iconUrl}
                defaultSvg={DeployIcon.Generic}
              />
              <MaybeLink link={action.contractLink}>
                <Hash
                  label={
                    action.contractPackageHash
                      ? t('Contract package hash')
                      : action.contractHash
                        ? t('Contract hash')
                        : undefined
                  }
                  value={
                    action.contractPackageHash ?? action.contractHash ?? ''
                  }
                  contractName={contractName}
                  variant={HashVariant.CaptionHash}
                  truncated={!inFull}
                  truncatedSize="base"
                  withCopyOnSelfClick={!action.contractLink}
                  color="contentAction"
                />
              </MaybeLink>
              {Boolean(contractName) && (
                <Typography
                  type="captionRegular"
                  color={'contentSecondary'}
                  ellipsis={!inFull}
                  style={inFull ? undefined : { maxWidth: 123 }}
                >
                  {contractName}
                </Typography>
              )}
            </AlignedFlexRowContainer>
          )}
          {isTxSignatureRequestUnknownContractAction(action) &&
            action.namedKey && (
              <AlignedFlexRowContainer
                gap={SpacingSize.Small}
                style={{ flexWrap: 'wrap' }}
              >
                <Typography type="captionRegular" color="contentSecondary">
                  <Trans t={t}>Named key</Trans>
                </Typography>
                <Typography
                  type="captionHash"
                  color="contentPrimary"
                  style={{ overflowWrap: 'anywhere', minWidth: 0 }}
                >
                  {showInvisibleCharacters(action.namedKey)}
                </Typography>
              </AlignedFlexRowContainer>
            )}
          <div
            ref={contentRef}
            style={{
              width: '100%',
              maxHeight:
                inFull || expanded ? undefined : `${collapsedHeight}px`,
              overflow: 'hidden',
              transition: 'max-height 0.3s ease'
            }}
          >
            <LeftAlignedFlexColumn gap={SpacingSize.Tiny}>
              <SignatureRequestArgs
                args={action.args}
                renderCustomValue={
                  renderCustomValue ??
                  (isUnsummarizedBurn ? renderUrefInFull : undefined)
                }
                orderArgs={
                  orderArgs ??
                  (isUnsummarizedBurn ? putBurnArgsFirst : undefined)
                }
              />
              {isTxSignatureRequestWasmProxyAction(action) &&
                Object.keys(action.proxyArgs).length > 0 && (
                  <>
                    <Typography type="captionRegular" color="contentSecondary">
                      <Trans t={t}>Arguments to the proxy</Trans>
                    </Typography>
                    <SignatureRequestArgs args={action.proxyArgs} />
                  </>
                )}
            </LeftAlignedFlexColumn>
          </div>
        </SimpleContainer>
      </div>

      {!inFull && overflowing && (
        <AlignedFlexRowContainer
          gap={SpacingSize.Small}
          onClick={() => setExpanded(prev => !prev)}
          role={'button'}
          style={{ cursor: 'pointer' }}
        >
          <Typography type="body" color="contentAction">
            <Trans t={t}>{expanded ? 'Show less' : 'Show more'}</Trans>
          </Typography>
          <SvgIcon
            src="assets/icons/chevron.svg"
            size={16}
            color={'contentAction'}
            style={{
              transition: 'transform 0.3s cubic-bezier(.4,2,.6,1), color 0.3s',
              transform: expanded ? 'rotate(-90deg)' : 'rotate(90deg)'
            }}
          />
        </AlignedFlexRowContainer>
      )}
    </LeftAlignedFlexColumn>
  );
};
