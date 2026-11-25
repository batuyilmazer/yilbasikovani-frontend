import type { KeyboardEvent } from 'react';

/** Keydown handler that runs `action` on Enter or Space, for custom controls with role="checkbox"/"button". */
export const onActivationKey =
  (action: () => void) =>
  (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  };
