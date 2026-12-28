import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { AlignedFlexRowContainer } from '@signature-request/pages/sign-transaction/signature-request-args';

import { SpacingSize } from '@libs/layout';
import { SvgIcon, Typography } from '@libs/ui/components';

interface ShowMoreButtonProps {
  expanded: boolean;
  onToggle: () => void;
}

export const ShowMoreButton = ({ expanded, onToggle }: ShowMoreButtonProps) => {
  const { t } = useTranslation();

  return (
    <AlignedFlexRowContainer
      gap={SpacingSize.Small}
      onClick={onToggle}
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
  );
};
