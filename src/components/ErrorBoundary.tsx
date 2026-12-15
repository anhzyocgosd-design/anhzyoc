import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/95 p-6 text-white">
          <div className="max-w-md rounded-lg border border-orange-500/40 bg-slate-800 p-6 shadow-2xl">
            <h2 className="font-rally text-xl font-bold text-orange-400">System Error</h2>
            <p className="mt-2 text-sm text-slate-200">
              Something went wrong while running the game. Please reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded bg-orange-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-orange-400"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
