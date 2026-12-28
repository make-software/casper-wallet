import debounce from 'lodash.debounce';
import type { ChangeEvent } from 'react';

const INPUT_DEBOUNCE_MS = 500;

interface RecipientInputHandlerParams {
  onChange: (event: ChangeEvent<HTMLInputElement>) => unknown;
  setRecipientPublicKey?: (value: string) => void;
  setRecipientName: (value: string) => void;
}

/**
 * Commits typed input after a pause. The name is cleared with the key it described, and callers
 * must `cancel()` before setting a recipient any other way, or the pending input replaces it.
 */
export const createRecipientInputHandler = ({
  onChange,
  setRecipientPublicKey,
  setRecipientName
}: RecipientInputHandlerParams) =>
  debounce((event: ChangeEvent<HTMLInputElement>) => {
    onChange(event);
    setRecipientPublicKey?.(event.target.value);
    setRecipientName('');
  }, INPUT_DEBOUNCE_MS);
