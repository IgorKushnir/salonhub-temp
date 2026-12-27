import { screen, waitFor, within } from '@testing-library/react';

type Tone = 'success' | 'error';

/** The texts of the toasts of one tone that are shown now. */
export const toasts = (tone: Tone) =>
  within(screen.getByTestId(`toasts-${tone}`))
    .queryAllByRole('paragraph')
    .map((toast) => toast.textContent);

/** Waits for the toast of this tone. Fails when there is more than one. */
export const findToast = (tone: Tone) =>
  waitFor(() => within(screen.getByTestId(`toasts-${tone}`)).getByRole('paragraph'));
