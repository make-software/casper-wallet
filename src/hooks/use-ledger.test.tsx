import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { useLedger } from './use-ledger';

let mockIsConnected: boolean;
const mockConnect = jest.fn();
const mockGetPreferredTransport = jest.fn();
const mockSubmitResume = {
  issued: jest.fn(() => jest.fn()),
  awaitingConnect: jest.fn(),
  dropped: jest.fn()
};

jest.mock('casper-wallet-core', () => ({
  ...jest.requireActual('casper-wallet-core'),
  createLedgerSubmitResume: () => mockSubmitResume
}));
jest.mock('react-redux', () => ({ useSelector: () => null }));
jest.mock('webextension-polyfill', () => ({}));
jest.mock('@popup/router', () => ({ RouterPath: {} }));
jest.mock('@background/close-current-window', () => ({}));
jest.mock('@background/create-open-window', () => ({}));
jest.mock('@background/redux/utils', () => ({}));
jest.mock('@hooks/ledger-permission-window-trigger', () => ({
  isLedgerPermissionWindowDocument: () => false,
  needsLedgerPermissionWindow: () => false
}));
jest.mock('@hooks/register-ledger-permission-window', () => ({}));
jest.mock('@libs/services/ledger', () => ({
  LedgerEventStatus: jest.requireActual('casper-wallet-core').LedgerEventStatus,
  getPreferredTransport: () => mockGetPreferredTransport(),
  ledger: {
    get isConnected() {
      return mockIsConnected;
    },
    connect: () => mockConnect()
  }
}));

const renderHook = (beforeLedgerActionCb: () => Promise<void>) => {
  const ledgerAction = jest.fn(async () => undefined);
  let api: ReturnType<typeof useLedger> | undefined;

  const Probe = () => {
    api = useLedger({ ledgerAction, beforeLedgerActionCb });

    return null;
  };

  renderToStaticMarkup(<Probe />);

  return { ...api!, ledgerAction };
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });

  return { promise, resolve };
};

describe('useLedger submit cancelled while it is being prepared', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetPreferredTransport.mockReset().mockResolvedValue('USB');
    mockConnect.mockReset().mockResolvedValue(undefined);
    global.document = { location: { search: '' } } as Document;
  });

  afterEach(() => {
    delete (global as { document?: Document }).document;
  });

  it.each([true, false])(
    'neither runs nor arms the action (device connected: %s)',
    async isConnected => {
      mockIsConnected = isConnected;
      const parked = deferred<void>();
      const hook = renderHook(() => parked.promise);

      const press = hook.makeSubmitLedgerAction('USB')();
      hook.cancelPendingLedgerAction();
      parked.resolve();
      await press;

      expect(hook.ledgerAction).not.toHaveBeenCalled();
      expect(mockSubmitResume.awaitingConnect).not.toHaveBeenCalled();
      expect(mockConnect).not.toHaveBeenCalled();
    }
  );

  it('does not connect when cancelled while the transport is checked', async () => {
    mockIsConnected = false;
    const transport = deferred<string>();
    mockGetPreferredTransport.mockReturnValueOnce(transport.promise);
    const hook = renderHook(async () => undefined);

    const press = hook.makeSubmitLedgerAction('USB')();
    await Promise.resolve();
    await Promise.resolve();
    expect(mockSubmitResume.awaitingConnect).toHaveBeenCalledTimes(1);
    hook.cancelPendingLedgerAction();
    transport.resolve('USB');
    await press;

    expect(mockConnect).not.toHaveBeenCalled();
  });

  it('runs a press made after a cancel', async () => {
    mockIsConnected = true;
    const hook = renderHook(async () => undefined);
    hook.cancelPendingLedgerAction();

    await hook.makeSubmitLedgerAction('USB')();

    expect(hook.ledgerAction).toHaveBeenCalledTimes(1);
  });

  it('connects and arms a press that was not cancelled', async () => {
    mockIsConnected = false;
    const hook = renderHook(async () => undefined);

    await hook.makeSubmitLedgerAction('USB')();

    expect(mockSubmitResume.awaitingConnect).toHaveBeenCalledTimes(1);
    expect(mockConnect).toHaveBeenCalledTimes(1);
  });
});
