import React, { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ServerStyleSheet, ThemeProvider } from 'styled-components';

import { lightTheme } from '@libs/ui/theme-config';

import { AmountRow, SimpleContainer } from './common';

jest.mock('react-i18next', () => ({
  Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTranslation: () => ({ t: (key: string) => key })
}));
// The real modules need a store, a DOM or an extension context.
jest.mock('react-redux', () => ({ useSelector: () => ({}) }));
jest.mock('@background/redux/settings/selectors', () => ({
  selectApiConfigBasedOnActiveNetwork: () => ({})
}));
jest.mock('@libs/services/contract-package', () => ({
  useFetchContractPackage: () => ({})
}));
jest.mock('@libs/layout', () => jest.requireActual('@libs/layout/containers'));
jest.mock('@libs/ui/components', () =>
  jest.requireActual('@libs/ui/components/typography/typography')
);
jest.mock('@libs/ui/components/account-info-icon/account-info-icon', () => ({
  AccountInfoIcon: () => null
}));
jest.mock('@libs/ui/components/hash/hash-tooltip', () => ({
  HashTooltip: () => null
}));
jest.mock('@libs/ui/components/portal-tooltip/portal-tooltip', () => ({
  PortalTooltip: () => null
}));
jest.mock('./contract-icon', () => ({ ContractIcon: () => null }));

const AMOUNT = '10,000,000,000,000,000,000,000,000,000';

const amountStyles = (props: Partial<ComponentProps<typeof AmountRow>>) => {
  const sheet = new ServerStyleSheet();

  try {
    const html = renderToStaticMarkup(
      sheet.collectStyles(
        <ThemeProvider theme={lightTheme}>
          <AmountRow label="of" amount={AMOUNT} symbol="TKN" {...props} />
        </ThemeProvider>
      )
    );
    const classNames = new RegExp(`class="([^"]*)">${AMOUNT}<`).exec(html)![1];
    const css = sheet.getStyleTags();

    return classNames
      .split(' ')
      .map(name => new RegExp(`\\.${name}\\{([^}]*)\\}`).exec(css)?.[1] ?? '')
      .join('');
  } finally {
    sheet.seal();
  }
};

describe('AmountRow', () => {
  it('cuts a long amount with an ellipsis by default', () => {
    const styles = amountStyles({});

    expect(styles).toContain('text-overflow:ellipsis');
    expect(styles).not.toContain('word-break');
  });

  it('wraps a long amount in full when asked to', () => {
    const styles = amountStyles({ wrapAmount: true });

    expect(styles).toContain('word-break:break-all');
    expect(styles).not.toContain('text-overflow');
    expect(styles).not.toContain('white-space:nowrap');
  });
});

describe('SimpleContainer', () => {
  const title = 't'.repeat(100);

  const render = (wrapTitle?: boolean) =>
    renderToStaticMarkup(
      <ThemeProvider theme={lightTheme}>
        <SimpleContainer title={title} wrapTitle={wrapTitle}>
          {null}
        </SimpleContainer>
      </ThemeProvider>
    );

  it('leaves a long title unbroken by default', () => {
    expect(render()).not.toContain('overflow-wrap');
  });

  it('breaks a long title when asked to', () => {
    expect(render(true)).toMatch(
      new RegExp(
        `<span[^>]*style="overflow-wrap:anywhere"[^>]*>${title}</span>`
      )
    );
  });

  it('lets the caller draw the title', () => {
    const markup = renderToStaticMarkup(
      <ThemeProvider theme={lightTheme}>
        <SimpleContainer
          title={title}
          renderTitle={text => <mark>{text}</mark>}
        >
          {null}
        </SimpleContainer>
      </ThemeProvider>
    );

    expect(markup).toContain(`<mark>${title}</mark>`);
    expect(markup).not.toContain('<span');
  });
});
