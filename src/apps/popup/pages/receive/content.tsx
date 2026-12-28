import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import styled from 'styled-components';

import { useTypedLocation } from '@popup/router';

import { selectVaultActiveAccount } from '@background/redux/vault/selectors';

import { useCopyToClipboard } from '@hooks/use-copy-to-clipboard';

import {
  ContentContainer,
  FlexColumn,
  ParagraphContainer,
  SpacingSize,
  VerticalSpaceContainer
} from '@libs/layout';
import { useFetchWalletBalance } from '@libs/services/balance-service';
import { useFetchCep18Tokens } from '@libs/services/cep18-service';
import {
  ActiveAccountPlate,
  QrCode,
  Tile,
  Typography
} from '@libs/ui/components';

import { getReceiveBalance } from './utils';

const Container = styled.div`
  padding: 20px 16px;
`;

const HashContainer = styled.div`
  cursor: pointer;

  &:hover span {
    color: ${({ theme }) => theme.color.contentAction};
  }
`;

export const ReceivePageContent = () => {
  const { t } = useTranslation();

  const activeAccount = useSelector(selectVaultActiveAccount);

  const { handleCopyOnClick, isClicked } = useCopyToClipboard(
    activeAccount?.publicKey || ''
  );

  const location = useTypedLocation();
  const token = location?.state?.tokenData;

  const { accountBalance } = useFetchWalletBalance();
  const { cep18Tokens } = useFetchCep18Tokens();

  const balance = getReceiveBalance(
    token,
    accountBalance.liquidBalance,
    cep18Tokens
  );

  return (
    <ContentContainer>
      <ParagraphContainer top={SpacingSize.XL}>
        <Typography type="header">
          <Trans t={t}>Receive tokens</Trans>
        </Typography>
      </ParagraphContainer>
      <ActiveAccountPlate
        label="To account"
        symbol={token?.symbol ?? ''}
        balance={balance}
      />
      <VerticalSpaceContainer top={SpacingSize.XXXL}>
        <Tile>
          <Container>
            <FlexColumn gap={SpacingSize.Medium}>
              <QrCode value={activeAccount?.publicKey || ''} size={296} />
              {isClicked ? (
                <Typography type="captionHash" color="contentPositive">
                  <Trans t={t}>Address copied!</Trans>
                </Typography>
              ) : (
                <HashContainer onClick={handleCopyOnClick}>
                  <Typography
                    type="captionHash"
                    color="contentPrimary"
                    overflowWrap
                  >
                    {activeAccount?.publicKey}
                  </Typography>
                </HashContainer>
              )}
            </FlexColumn>
          </Container>
        </Tile>
      </VerticalSpaceContainer>
    </ContentContainer>
  );
};
