import BodyEstimator from '@/components/BodyEstimator';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Header */}
      <header className="border-b border-slate-800/60 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <svg
                className="w-4 h-4 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white leading-none">
                Body Estimator
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">Powered by MediaPipe</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Client-side only
            </span>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Hero */}
        <div className="text-center mb-10">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight">
            Estimate Body Measurements
          </h2>
          <p className="text-slate-400 text-base sm:text-lg max-w-xl mx-auto leading-relaxed">
            Upload a full-body photo to get accurate body measurements using AI
            pose detection — no data ever leaves your device.
          </p>
        </div>

        {/* Requirements banner */}
        <div className="mb-8 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <div className="flex gap-3">
            <div className="shrink-0 mt-0.5">
              <svg
                className="w-5 h-5 text-amber-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                />
              </svg>
            </div>
            <div>
              <p className="text-amber-300 font-medium text-sm mb-1">
                Photo requirements for accurate results
              </p>
              <ul className="text-amber-200/70 text-xs space-y-0.5 list-none">
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-amber-400/60 shrink-0" />
                  Full body visible — head to feet, no cropping
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-amber-400/60 shrink-0" />
                  Person standing straight, arms slightly away from body
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-amber-400/60 shrink-0" />
                  Good, even lighting — avoid strong backlight or shadows
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-amber-400/60 shrink-0" />
                  Front-facing or side-facing pose, plain background preferred
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Body estimator component */}
        <BodyEstimator />
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-800/60 mt-16 py-6">
        <div className="max-w-6xl mx-auto px-4 text-center text-slate-500 text-xs">
          <p>
            All processing is done locally in your browser using{' '}
            <span className="text-slate-400">MediaPipe Pose</span>. No images
            or data are uploaded to any server.
          </p>
        </div>
      </footer>
    </main>
  );
}
