import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { AppProviders } from '../app/AppProviders';
import type { AppProviderProps } from '../context/AppContext';
import { buildAirQualitySnapshot } from './builders';

interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  providerProps?: Omit<AppProviderProps, 'children'>;
}

/**
 * Renders a React component wrapped in `AppProviders` with deterministic test defaults
 * (no network fetch unless explicitly enabled via `skipInitialFetch: false`).
 *
 * @param ui - React element under test.
 * @param options - Testing Library render options plus optional `providerProps`.
 * @returns Standard Testing Library render result.
 */
export function renderWithProviders(
  ui: ReactElement,
  { providerProps, ...renderOptions }: RenderWithProvidersOptions = {},
) {
  const mergedProviderProps: Omit<AppProviderProps, 'children'> = {
    initialSnapshot: buildAirQualitySnapshot(),
    skipInitialFetch: true,
    ...providerProps,
  };

  return render(ui, {
    wrapper: ({ children }) => (
      <AppProviders {...mergedProviderProps}>{children}</AppProviders>
    ),
    ...renderOptions,
  });
}
