import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * React error boundary preventing unexpected render exceptions from crashing the entire workspace.
 * Resets cleanly when the user clicks "Reload Section" or when remounted via a React key.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error details are intentionally kept out of user-facing alerts for safety
  }

  handleReset = (): void => {
    this.setState({ hasError: false });
  };

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <section role="alert" className="rounded-xl border border-rose-200 bg-white p-8">
          <h2 className="text-lg font-semibold text-slate-900">
            This section encountered an unexpected display error
          </h2>
          <p className="mt-2 max-w-xl text-sm text-slate-600">
            Your saved household preferences and location remain intact. Reload this
            section to continue.
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Reload Section
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
