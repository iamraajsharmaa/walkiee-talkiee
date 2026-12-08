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
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A0A] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#141414] border border-white/10 rounded-2xl p-6">
            <h2 className="text-xl font-bold tracking-tight text-white">Transceiver Reset Required</h2>
            <p className="mt-2 text-sm text-neutral-400 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#E50914] text-white text-sm font-semibold hover:bg-[#c80812] transition-colors"
            >
              Reload Radio Interface
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
