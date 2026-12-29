import { LedgerSubmitResume } from 'casper-wallet-core';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { useLedger } from './use-ledger';

let mockIsConnected: boolean;
const mockConnect = jest.fn();
const mockGetPreferredTransport = jest.fn();
let mockSubmitResume: jest.Mocked<LedgerSubmitResume>;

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

// The real core state machine behind spies, so a test can read whether a submit is still armed.
const createSpiedSubmitResume = (): jest.Mocked<LedgerSubmitResume> => {
  const real = jest
    .requireActual<typeof import('casper-wallet-core')>('casper-wallet-core')
    .createLedgerSubmitResume();

  return {
    issued: jest.fn(real.issued),
    awaitingConnect: jest.fn(real.awaitingConnect),
    deviceLeft: jest.fn(real.deviceLeft),
    outcomeReported: jest.fn(real.outcomeReported),
    dropped: jest.fn(real.dropped),
    shouldResume: jest.fn(real.shouldResume),
    resumed: jest.fn(real.resumed)
  };
};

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
    mockSubmitResume = createSpiedSubmitResume();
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

  it('does not reach the callback when cancelled while the transport is picked', async () => {
    mockIsConnected = false;
    const transport = deferred<string | undefined>();
    mockGetPreferredTransport.mockReturnValueOnce(transport.promise);
    const beforeLedgerActionCb = jest.fn(async () => undefined);
    const hook = renderHook(beforeLedgerActionCb);

    const press = hook.makeSubmitLedgerAction()();
    hook.cancelPendingLedgerAction();
    transport.resolve(undefined);
    await press;

    expect(beforeLedgerActionCb).not.toHaveBeenCalled();
  });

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

  it('disarms a submit waiting for the device', async () => {
    mockIsConnected = false;
    const hook = renderHook(async () => undefined);
    await hook.makeSubmitLedgerAction('USB')();
    expect(mockSubmitResume.shouldResume()).toBe(true);

    hook.cancelPendingLedgerAction();

    expect(mockSubmitResume.shouldResume()).toBe(false);
  });

  it('connects and arms a press that was not cancelled', async () => {
    mockIsConnected = false;
    const hook = renderHook(async () => undefined);

    await hook.makeSubmitLedgerAction('USB')();

    expect(mockSubmitResume.awaitingConnect).toHaveBeenCalledTimes(1);
    expect(mockConnect).toHaveBeenCalledTimes(1);
  });
});
