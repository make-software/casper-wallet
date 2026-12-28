const invisibleCharacters =
  /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/gu;

/**
 * Draws control, bidirectional and zero-width characters as `\uXXXX`, so text
 * chosen by a dApp cannot read differently from the text that is signed.
 */
export const showInvisibleCharacters = (text: string): string =>
  text.replace(invisibleCharacters, character => {
    const code = character.codePointAt(0)!.toString(16).toUpperCase();

    return code.length > 4 ? `\\u{${code}}` : `\\u${code.padStart(4, '0')}`;
  });
