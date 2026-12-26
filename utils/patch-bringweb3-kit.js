/**
 * Webpack loader that patches `@bringweb3/chrome-extension-kit`, which has no option for either:
 * no offers or requests on search engine pages, and only Bring's own origins trusted.
 * The kit is pinned and minified: after changing its version, re-derive every `find` below.
 */

const HELPERS = `
const casperIsSearchPage = url => {
  try {
    return /^(www\\.)?google\\.(com?\\.)?[a-z]{2,3}$|(^|\\.)(bing|duckduckgo)\\.com$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
};
const casperIsBringOrigin = origin =>
  /^https:\\/\\/([a-z0-9-]+\\.)*bringweb3\\.io$/.test(origin);
const casperAssertBringUrl = url => {
  if (!casperIsBringOrigin(new URL(url).origin)) throw new Error('Untrusted iframe URL');
};
`;

const PATCHES = [
  {
    name: 'skip the link scan on search pages',
    find: 'if(!await c.get("popupEnabled"))return;let m=await he(l,"i")',
    replace:
      'if(casperIsSearchPage(l)||!await c.get("popupEnabled"))return;let m=await he(l,"i")'
  },
  {
    name: 'skip the URL check on search pages',
    find: 'if(!await c.get("popupEnabled"))return;let u=await chrome.tabs.get(s)',
    replace:
      'if(casperIsSearchPage(l)||!await c.get("popupEnabled"))return;let u=await chrome.tabs.get(s)'
  },
  {
    name: 'inject only iframes served by Bring',
    find: 'return A&&(w.userId=A),Q=Re(',
    replace: 'return A&&(w.userId=A),casperAssertBringUrl(y),Q=Re('
  },
  {
    name: 'ignore messages from other origins',
    find: 'if(i==="bringweb3"&&!(',
    replace: 'if(i==="bringweb3"&&casperIsBringOrigin(e.origin)&&!('
  },
  {
    name: 'treat only frames served by Bring as its portal',
    find: 'X(window.document.location.origin).endsWith("bringweb3.io")',
    replace: 'casperIsBringOrigin(window.document.location.origin)'
  },
  {
    name: 'ignore portal messages from other origins',
    find: 'if(!o.data||o.data.from!=="bringweb3"||o.data.action!=="PORTAL_ACTIVATE")return',
    replace:
      'if(!casperIsBringOrigin(o.origin)||!o.data||o.data.from!=="bringweb3"||o.data.action!=="PORTAL_ACTIVATE")return'
  }
];

module.exports = function patchBringWeb3Kit(source) {
  let patched = source;

  for (const { name, find, replace } of PATCHES) {
    const count = patched.split(find).length - 1;

    if (count !== 1) {
      throw new Error(
        `bringweb3 kit patch "${name}": expected 1 match, found ${count}. The kit's bundle changed; update utils/patch-bringweb3-kit.js.`
      );
    }

    patched = patched.replace(find, () => replace);
  }

  return HELPERS + patched;
};
