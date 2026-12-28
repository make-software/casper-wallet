const hiddenText =
  /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]|(?! )\p{Zs}|^ +| +$| {2,}/gu;

const toCode = (character: string): string => {
  const code = character.codePointAt(0)!.toString(16).toUpperCase();

  return code.length > 4 ? `\\u{${code}}` : `\\u${code.padStart(4, '0')}`;
};

/**
 * Draws control, bidirectional, zero-width and blank characters as `\uXXXX`, so
 * text chosen by a dApp cannot read differently from the text that is signed.
 * An ordinary space is drawn that way only at either end or next to another.
 */
export const showInvisibleCharacters = (text: string): string =>
  text.replace(hiddenText, hidden => Array.from(hidden, toCode).join(''));
