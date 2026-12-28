import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { DefaultActionRows } from './default-action-rows';

jest.mock('@popup/pages/deploy-details/components/common', () => ({
  ContractInfoRow: () => null,
  SimpleContainer: ({ wrapTitle }: { wrapTitle?: boolean }) => (
    <p data-wraps={Boolean(wrapTitle)} />
  )
}));

const render = (wrapTitle?: boolean) =>
  renderToStaticMarkup(
    <DefaultActionRows
      title="title"
      contractName="Market"
      contractPackageHash={'ab'.repeat(32)}
      wrapTitle={wrapTitle}
    />
  );

describe('DefaultActionRows', () => {
  it('leaves a long title unbroken unless asked', () => {
    expect(render()).toContain('data-wraps="false"');
  });

  it('passes on the request to break a long title', () => {
    expect(render(true)).toContain('data-wraps="true"');
  });
});
