import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Something went wrong while syncing with the LaLuna DTR database.';
      if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Database permission check failed. Please sign in with a verified Google account or refresh the terminal.';
      } else if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyMessage =
          'Daily database quota reached. Quota resets at midnight Pacific time.';
      }

      return (
        <div className="min-h-screen bg-[#070708] text-[#FAFAFA] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#111113] border border-white/[0.1] rounded-[28px] p-7 text-center space-y-5 shadow-[0_16px_48px_rgba(0,0,0,0.55)]">
            <div className="w-12 h-12 rounded-full bg-[#FF453A]/15 text-[#FF453A] mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-xl font-bold tracking-[-0.025em] text-white">
                Terminal Sync Interrupted
              </h1>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                {friendlyMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#F25C05] text-white text-sm font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Terminal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
