import type { ChangeEvent } from 'react';

import { createRecipientInputHandler } from './recipient-input-handler';

const typed = (value: string) =>
  ({ target: { value } }) as ChangeEvent<HTMLInputElement>;

const setup = () => {
  const setters = {
    onChange: jest.fn(),
    setRecipientPublicKey: jest.fn(),
    setRecipientName: jest.fn()
  };

  return { ...setters, handler: createRecipientInputHandler(setters) };
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('createRecipientInputHandler', () => {
  it('replaces the key and clears the name of the earlier recipient', () => {
    const { handler, onChange, setRecipientPublicKey, setRecipientName } =
      setup();

    handler(typed('01ab'));
    jest.advanceTimersByTime(500);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(setRecipientPublicKey).toHaveBeenCalledWith('01ab');
    expect(setRecipientName).toHaveBeenCalledWith('');
  });

  it('commits only the last of several quick changes', () => {
    const { handler, setRecipientPublicKey } = setup();

    handler(typed('0'));
    jest.advanceTimersByTime(499);
    handler(typed('01'));
    jest.advanceTimersByTime(500);

    expect(setRecipientPublicKey.mock.calls).toEqual([['01']]);
  });

  it('commits nothing after cancel', () => {
    const { handler, onChange, setRecipientPublicKey, setRecipientName } =
      setup();

    handler(typed('01ab'));
    handler.cancel();
    jest.advanceTimersByTime(500);

    expect(onChange).not.toHaveBeenCalled();
    expect(setRecipientPublicKey).not.toHaveBeenCalled();
    expect(setRecipientName).not.toHaveBeenCalled();
  });

  it('works without a public key setter, as the NFT flow uses it', () => {
    const onChange = jest.fn();
    const setRecipientName = jest.fn();
    const handler = createRecipientInputHandler({ onChange, setRecipientName });

    handler(typed('01ab'));
    jest.advanceTimersByTime(500);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(setRecipientName).toHaveBeenCalledWith('');
  });
});
