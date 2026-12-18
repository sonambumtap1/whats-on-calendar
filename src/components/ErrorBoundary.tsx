import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let displayMessage = 'An unexpected error occurred while displaying the calendar.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        displayMessage = parsed.error.includes('Missing or insufficient permissions')
          ? 'Access was declined by database security rules. Please refresh or sign in with an authorized account.'
          : parsed.error;
      }
    } catch {
      if (error.message) displayMessage = error.message;
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application error boundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-surface border border-hairline rounded-lg p-8">
            <p className="text-xs font-mono tracking-wider uppercase text-ink-muted mb-2">
              Unable to load view
            </p>
            <h1 className="font-serif text-2xl text-brand mb-3">
              Something interrupted the calendar
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-brand text-white text-sm font-medium rounded-md hover:bg-brand-hover transition-colors whitespace-nowrap"
            >
              Reload calendar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
