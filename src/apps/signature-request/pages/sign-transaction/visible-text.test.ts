import { showInvisibleCharacters } from './visible-text';

describe('showInvisibleCharacters', () => {
  it.each([
    [
      'refund \u202Eelbadnufer-non\u202C',
      'refund \\u202Eelbadnufer-non\\u202C'
    ],
    ['amount\u200B', 'amount\\u200B'],
    ['a\u2066b\u2069', 'a\\u2066b\\u2069'],
    ['a\u200Fb\u061Cc', 'a\\u200Fb\\u061Cc'],
    ['a\u200C\u200D\u2060\uFEFFb', 'a\\u200C\\u200D\\u2060\\uFEFFb'],
    ['amo\u00ADunt', 'amo\\u00ADunt'],
    ['amount\uFE00', 'amount\\uFE00'],
    ['amount\u3164', 'amount\\u3164'],
    ['line\nbreak\ttab\u0000', 'line\\u000Abreak\\u0009tab\\u0000'],
    ['a\u2028b\u2029c', 'a\\u2028b\\u2029c'],
    ['a\u{E0041}b', 'a\\u{E0041}b']
  ])('draws %j as %s', (text, shown) => {
    expect(showInvisibleCharacters(text)).toBe(shown);
  });

  it.each(['', 'amount', 'pay <1000 CSPR> now', 'Сума 金額 مبلغ', 'a b  c'])(
    'leaves %j as it is',
    text => {
      expect(showInvisibleCharacters(text)).toBe(text);
    }
  );
});
