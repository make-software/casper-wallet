import React, { useEffect, useRef, useState } from 'react';

import { ShowMoreButton } from '@signature-request/pages/sign-transaction/show-more-button';

import { Typography } from '@libs/ui/components';

const maxLines = 3;

interface ClampedTextProps {
  type: 'bodySemiBold' | 'captionHash';
  text: string;
}

/** Text whose length a dApp controls, kept from pushing the rows below it out of view. */
export const ClampedText = ({ type, text }: ClampedTextProps) => {
  const textRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const element = textRef.current;

    if (element && !expanded) {
      setOverflowing(element.scrollHeight > element.clientHeight);
    }
  }, [text, expanded]);

  return (
    <div style={{ minWidth: 0 }}>
      <div
        ref={textRef}
        style={
          expanded
            ? undefined
            : {
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: maxLines
              }
        }
      >
        <Typography
          type={type}
          color="contentPrimary"
          style={{ overflowWrap: 'anywhere' }}
        >
          {text}
        </Typography>
      </div>
      {overflowing && (
        <ShowMoreButton
          expanded={expanded}
          onToggle={() => setExpanded(prev => !prev)}
        />
      )}
    </div>
  );
};
