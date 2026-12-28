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
    ['a\u{E0041}b', 'a\\u{E0041}b'],
    ['amount\u00A0', 'amount\\u00A0'],
    ['a\u2003b', 'a\\u2003b'],
    ['a\u1680b\u202Fc\u3000d', 'a\\u1680b\\u202Fc\\u3000d'],
    ['amount\u2800', 'amount\\u2800'],
    ['amount\uFFFC', 'amount\\uFFFC'],
    ['amount\u181A', 'amount\\u181A'],
    ['a\uFB0Fb', 'a\\uFB0Fb'],
    ['amount ', 'amount\\u0020'],
    [' amount', '\\u0020amount'],
    [' ', '\\u0020'],
    ['a b  c', 'a b\\u0020\\u0020c']
  ])('draws %j as %s', (text, shown) => {
    expect(showInvisibleCharacters(text)).toBe(shown);
  });

  it.each(['', 'amount', 'pay <1000 CSPR> now', 'Сума 金額 مبلغ', 'a b c'])(
    'leaves %j as it is',
    text => {
      expect(showInvisibleCharacters(text)).toBe(text);
    }
  );
});
