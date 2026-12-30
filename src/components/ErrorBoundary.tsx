import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kendala tak terduga.' };
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#0c1b29] p-6 text-slate-100">
          <div className="max-w-md border border-white/15 bg-[#122636] p-8 text-center">
            <h1 className="font-display text-2xl font-semibold">Santri Al-Mukaromah</h1>
            <p className="mt-3 text-sm text-slate-300">
              Halaman mengalami gangguan sementara. Silakan muat ulang untuk melanjutkan permainan.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
