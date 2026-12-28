import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { DefaultActionRows } from './default-action-rows';

jest.mock('@popup/pages/deploy-details/components/common', () => ({
  ContractInfoRow: () => null,
  SimpleContainer: ({
    title,
    renderTitle = text => <p>{text}</p>
  }: {
    title: string;
    renderTitle?: (title: string) => React.JSX.Element;
  }) => renderTitle(title)
}));

const render = (renderTitle?: (title: string) => React.JSX.Element) =>
  renderToStaticMarkup(
    <DefaultActionRows
      title="title"
      contractName="Market"
      contractPackageHash={'ab'.repeat(32)}
      renderTitle={renderTitle}
    />
  );

describe('DefaultActionRows', () => {
  it('leaves the title to the container by default', () => {
    expect(render()).toBe('<p>title</p>');
  });

  it('passes on how to draw the title', () => {
    expect(render(text => <mark>{text}</mark>)).toBe('<mark>title</mark>');
  });
});
