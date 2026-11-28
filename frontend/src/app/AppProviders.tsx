import type { ReactNode } from 'react';
import { AppProvider, type AppProviderProps } from '../context/AppContext';

/**
 * Top-level provider composition boundary for runtime and test harnesses.
 *
 * @param props - Provider children and optional test state overrides.
 * @returns Wrapped application tree.
 * @complexity O(1)
 */
export function AppProviders(props: AppProviderProps): ReactNode {
  return <AppProvider {...props} />;
}
