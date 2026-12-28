import debounce from 'lodash.debounce';
import type { ChangeEvent, FocusEvent } from 'react';

const INPUT_DEBOUNCE_MS = 500;

interface RecipientInputHandlerParams {
  onChange: (event: ChangeEvent<HTMLInputElement>) => unknown;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => unknown;
  setRecipientPublicKey?: (value: string) => void;
  setRecipientName: (value: string) => void;
}

/**
 * Commits typed input after a pause, holding back a blur until then. The name is cleared with the
 * key it described; `cancel()` before setting a recipient any other way, or pending input wins.
 */
export const createRecipientInputHandler = ({
  onChange,
  onBlur,
  setRecipientPublicKey,
  setRecipientName
}: RecipientInputHandlerParams) => {
  let isPending = false;
  let heldBlur: FocusEvent<HTMLInputElement> | undefined;

  const commit = debounce((event: ChangeEvent<HTMLInputElement>) => {
    isPending = false;
    onChange(event);
    setRecipientPublicKey?.(event.target.value);
    setRecipientName('');

    if (heldBlur) {
      onBlur?.(heldBlur);
    }
  }, INPUT_DEBOUNCE_MS);

  return Object.assign(
    (event: ChangeEvent<HTMLInputElement>) => {
      isPending = true;
      heldBlur = undefined;
      commit(event);
    },
    {
      onBlur: (event: FocusEvent<HTMLInputElement>) => {
        if (isPending) {
          heldBlur = event;
        } else {
          onBlur?.(event);
        }
      },
      cancel: () => {
        isPending = false;
        commit.cancel();
      }
    }
  );
};
