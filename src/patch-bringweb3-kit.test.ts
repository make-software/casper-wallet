import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { compileFunction } from 'vm';

import patchBringWeb3Kit from '../utils/patch-bringweb3-kit';

const KIT_SOURCE = fs.readFileSync(
  path.join(
    __dirname,
    '../node_modules/@bringweb3/chrome-extension-kit/dist/index.mjs'
  ),
  'utf8'
);

interface Kit {
  bringInitBackground: (config: object) => Promise<void>;
  bringInitContentScript: (config: object) => Promise<void>;
}

const EXTENSION_ID = 'wallet-id';

// Runs the shipped ESM bundle against stubbed browser globals.
const loadKit = (source: string, globals: Record<string, unknown>): Kit => {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  });
  const exports = {} as Kit;
  const names = Object.keys(globals);

  compileFunction(outputText, ['require', 'exports', ...names])(
    require,
    exports,
    ...names.map(name => globals[name])
  );

  return exports;
};

const flush = async () => {
  for (let i = 0; i < 50; i++) {
    await new Promise(resolve => setImmediate(resolve));
  }
};

const visit = async (source: string, url: string) => {
  const store: Record<string, unknown> = {};
  const requests: string[] = [];
  const messages: string[] = [];
  let onUpdated: (id: number, change: object, tab: object) => void = () => {};

  const fetch = async (requestUrl: string) => {
    requests.push(new URL(requestUrl).pathname);

    return {
      json: async () =>
        requestUrl.includes('/domains')
          ? {
              // The kit matches against the reversed host.
              relevantDomains: [
                '(moc|ku\\.oc|ed)\\.(elgoog|gnib|ogkcudkcud)/',
                'moc\\.tnahcrem(\\.\\w+)*/',
                'moc\\.elgoog\\.erots/'
              ],
              flags: ['', '', ''],
              types: ['ki', 'di', 'di'],
              postPurchaseUrls: [],
              nextUpdateTimestamp: 1e6
            }
          : {
              isValid: false,
              time: 1000,
              quietDomainType: 'd',
              verifiedMatch: { match: 'none.example', isRegex: false }
            }
    };
  };

  const chrome = {
    runtime: { id: EXTENSION_ID, onMessage: { addListener: () => {} } },
    storage: {
      local: {
        get: ([key]: string[], done: (r: object) => void) =>
          done(key in store ? { [key]: store[key] } : {}),
        set: (items: object, done: () => void) => {
          Object.assign(store, items);
          done();
        },
        remove: ([key]: string[], done: () => void) => {
          delete store[key];
          done();
        }
      }
    },
    tabs: {
      get: (id: number, done?: (tab: object) => void) =>
        done ? done({ id, url }) : Promise.resolve({ id, url }),
      query: async () => [],
      sendMessage: (
        _id: number,
        message: { action: string },
        _options: object,
        done: (r: object) => void
      ) => {
        messages.push(message.action);
        done({ status: 'success', links: [] });
      },
      onRemoved: { addListener: () => {} },
      onUpdated: {
        addListener: (listener: typeof onUpdated) => {
          onUpdated = listener;
        }
      }
    }
  };

  await loadKit(source, { chrome, fetch }).bringInitBackground({
    identifier: 'key',
    apiEndpoint: 'sandbox',
    isEnabledByDefault: true
  });
  requests.length = 0;

  onUpdated(1, { url, status: 'complete' }, { url });
  await flush();

  return {
    checked: requests.some(request => request.endsWith('/check/popup')),
    scanned: messages.includes('GET_PAGE_LINKS'),
    requests
  };
};

const openPage = async (source: string) => {
  const listeners: Record<string, (event: object) => void> = {};
  let onMessage: (
    m: object,
    s: object,
    r: (v: object) => void
  ) => void = () => {};
  const promptLogin = jest.fn();
  const location = { href: 'https://merchant.com/' };
  const document = {
    location,
    referrer: '',
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({ style: {}, setAttribute: () => {} }),
    documentElement: { appendChild: () => {} }
  };
  const window: Record<string, unknown> = {
    document,
    addEventListener: (type: string, listener: (event: object) => void) => {
      listeners[type] = listener;
    }
  };
  window.self = window.top = window;

  const chrome = {
    runtime: {
      id: EXTENSION_ID,
      onMessage: {
        addListener: (listener: typeof onMessage) => {
          onMessage = listener;
        }
      }
    }
  };

  await loadKit(source, {
    chrome,
    window,
    document,
    location,
    console: { ...console, log: () => {} }
  }).bringInitContentScript({
    getWalletAddress: async () => undefined,
    promptLogin,
    walletAddressListeners: ['changed'],
    theme: 'dark',
    text: 'lower'
  });

  return {
    promptLogin,
    post: (origin: string) =>
      listeners.message({
        origin,
        data: {
          from: 'bringweb3',
          action: 'PROMPT_LOGIN',
          extensionId: EXTENSION_ID
        }
      }),
    inject: (iframeUrl: string) => {
      const respond = jest.fn();
      onMessage(
        {
          from: 'bringweb3',
          action: 'INJECT',
          domain: 'merchant.com',
          page: '',
          token: 't',
          iframeUrl
        },
        {},
        respond
      );

      return respond;
    }
  };
};

describe('patch-bringweb3-kit', () => {
  const patched = patchBringWeb3Kit(KIT_SOURCE);

  it('fails when the kit no longer contains the patched code', () => {
    expect(() => patchBringWeb3Kit('export{};')).toThrow(/found 0/);
    expect(() => patchBringWeb3Kit(KIT_SOURCE + KIT_SOURCE)).toThrow(/found 2/);
  });

  describe('search pages', () => {
    it('are checked and scanned by the unpatched kit', async () => {
      expect(
        await visit(KIT_SOURCE, 'https://www.google.com/search?q=airbnb')
      ).toMatchObject({ checked: true, scanned: true });
    });

    it.each([
      'https://www.google.com/search?q=airbnb',
      'https://google.de/search?q=airbnb',
      'https://www.google.co.uk/search?q=airbnb',
      'https://www.bing.com/search?q=airbnb',
      'https://duckduckgo.com/?q=airbnb'
    ])('sends nothing for %s', async url => {
      expect(await visit(patched, url)).toEqual({
        checked: false,
        scanned: false,
        requests: []
      });
    });

    it.each([
      'https://www.merchant.com/',
      'https://www.google.merchant.com/',
      'https://store.google.com/'
    ])('leaves %s working', async url => {
      expect(await visit(patched, url)).toMatchObject({
        checked: true,
        scanned: true
      });
    });
  });

  describe('iframe messages', () => {
    it.each([
      'https://evil.com',
      'https://evilbringweb3.io',
      'https://bringweb3.io.evil.com',
      'http://popup.bringweb3.io',
      'null'
    ])('are ignored from %s', async origin => {
      const page = await openPage(patched);
      page.post(origin);

      expect(page.promptLogin).not.toHaveBeenCalled();
    });

    it('are accepted from Bring', async () => {
      const page = await openPage(patched);
      page.post('https://popup.bringweb3.io');

      expect(page.promptLogin).toHaveBeenCalledTimes(1);
    });

    it('are accepted from the injected iframe on another host', async () => {
      const page = await openPage(patched);
      const respond = page.inject('https://offers.example/popup');
      page.post('https://offers.example');

      expect(respond).toHaveBeenCalledWith({ status: 'success' });
      expect(page.promptLogin).toHaveBeenCalledTimes(1);
    });
  });
});
