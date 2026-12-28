import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UseFormReturn, useForm } from 'react-hook-form';

import { TransferNftRecipientFormValues } from '@libs/ui/forms/transfer-nft';

import { RecipientTabs } from './recipient-tabs';

const mockCaptured: { input?: any; select?: any } = {};

jest.mock('react-redux', () => ({ useSelector: () => [] }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));
jest.mock('@libs/layout', () => ({
  SpacingSize: {},
  VerticalSpaceContainer: ({ children }: any) => <>{children}</>
}));
jest.mock('@libs/ui/components', () => ({
  Input: (props: any) => {
    mockCaptured.input = props;
    return null;
  },
  SvgIcon: () => null,
  Tab: ({ children }: any) => <>{children}</>,
  Tabs: ({ children }: any) => <>{children}</>
}));
jest.mock('@libs/services/account-info', () => ({
  useFetchAccountsInfo: () => undefined
}));
jest.mock('./components/recent-list', () => ({
  RecentList: ({ handleSelectRecipient }: any) => {
    mockCaptured.select = handleSelectRecipient;
    return null;
  }
}));
jest.mock('./components/contacts-list', () => ({ ContactsList: () => null }));
jest.mock('./components/my-accounts-list', () => ({
  MyAccountsList: () => null
}));
jest.mock('./components/search-item-by-cspr-name', () => ({
  SearchItemByCsprName: () => null
}));
jest.mock('./components/search-item-by-public-key', () => ({
  SearchItemByPublicKey: () => null
}));
jest.mock('./components/selected-recipient', () => ({
  SelectedRecipient: () => null
}));

const inputEvent = (type: 'change' | 'blur', value: string) => ({
  type,
  target: { name: 'recipientPublicKey', value }
});

const renderTabs = () => {
  const setRecipientName = jest.fn();
  const setRecipientPublicKey = jest.fn();
  let form!: UseFormReturn<TransferNftRecipientFormValues>;

  const Harness = () => {
    form = useForm<TransferNftRecipientFormValues>({
      mode: 'onChange',
      defaultValues: { recipientPublicKey: 'previous-key' }
    });

    return (
      <RecipientTabs
        recipientForm={form as any}
        setRecipientName={setRecipientName}
        setRecipientPublicKey={setRecipientPublicKey}
        recipientName="Bob"
        setShowSelectedRecipient={jest.fn()}
        showSelectedRecipient={false}
      />
    );
  };

  renderToStaticMarkup(<Harness />);
  // A static render runs no effects, so stand in for useForm's mount effect.
  form.control._state.mount = true;

  return {
    setRecipientName,
    setRecipientPublicKey,
    key: () => form.getValues('recipientPublicKey'),
    isTouched: () => !!form.control._formState.touchedFields.recipientPublicKey,
    type: (value: string) =>
      mockCaptured.input.onChange(inputEvent('change', value)),
    blur: (value: string) =>
      mockCaptured.input.onBlur(inputEvent('blur', value))
  };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('RecipientTabs', () => {
  it('leaves the key and name alone when focus leaves during the pause', () => {
    const tabs = renderTabs();

    tabs.type('typed-key');
    tabs.blur('typed-key');

    expect(tabs.key()).toBe('previous-key');
    expect(tabs.setRecipientName).not.toHaveBeenCalled();
  });

  it('commits the key, the name and the blur together after the pause', () => {
    const tabs = renderTabs();

    tabs.type('typed-key');
    tabs.blur('typed-key');
    jest.advanceTimersByTime(500);

    expect(tabs.key()).toBe('typed-key');
    expect(tabs.setRecipientName).toHaveBeenLastCalledWith('');
    expect(tabs.isTouched()).toBe(true);
  });

  it('keeps the selected recipient over input still pending', () => {
    const tabs = renderTabs();

    tabs.type('typed-key');
    tabs.blur('typed-key');
    mockCaptured.select('contact-key', 'Alice');
    jest.advanceTimersByTime(500);

    expect(tabs.key()).toBe('contact-key');
    expect(tabs.setRecipientPublicKey).toHaveBeenLastCalledWith('contact-key');
    expect(tabs.setRecipientName).toHaveBeenLastCalledWith('Alice');
  });

  it('stays empty when cleared while input is pending', () => {
    const tabs = renderTabs();

    tabs.type('typed-key');
    tabs.blur('typed-key');
    mockCaptured.input.suffixIcon.props.onClick();
    jest.advanceTimersByTime(500);

    expect(tabs.key()).toBe('');
    expect(tabs.setRecipientPublicKey).toHaveBeenLastCalledWith('');
    expect(tabs.setRecipientName).toHaveBeenLastCalledWith('');
  });
});
