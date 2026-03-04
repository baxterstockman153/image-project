'use client';

interface MeasurementCardProps {
  label: string;
  icon: React.ReactNode;
  valueReal: number | null;
  unit: 'cm' | 'in';
  percentage: number | null;
  lowConfidence?: boolean;
  color?: string; // Tailwind color class for accent
}

export default function MeasurementCard({
  label,
  icon,
  valueReal,
  unit,
  percentage,
  lowConfidence = false,
  color = 'sky',
}: MeasurementCardProps) {
  const colorMap: Record<string, { bg: string; border: string; text: string; bar: string }> = {
    sky: {
      bg: 'bg-sky-400/5',
      border: 'border-sky-500/20',
      text: 'text-sky-400',
      bar: 'bg-sky-500',
    },
    emerald: {
      bg: 'bg-emerald-400/5',
      border: 'border-emerald-500/20',
      text: 'text-emerald-400',
      bar: 'bg-emerald-500',
    },
    violet: {
      bg: 'bg-violet-400/5',
      border: 'border-violet-500/20',
      text: 'text-violet-400',
      bar: 'bg-violet-500',
    },
    amber: {
      bg: 'bg-amber-400/5',
      border: 'border-amber-500/20',
      text: 'text-amber-400',
      bar: 'bg-amber-500',
    },
    rose: {
      bg: 'bg-rose-400/5',
      border: 'border-rose-500/20',
      text: 'text-rose-400',
      bar: 'bg-rose-500',
    },
  };

  const c = colorMap[color] ?? colorMap['sky'];

  const formattedValue =
    valueReal !== null
      ? unit === 'cm'
        ? `${valueReal.toFixed(1)} cm`
        : `${valueReal.toFixed(1)} in`
      : '—';

  const formattedPct =
    percentage !== null ? `${percentage.toFixed(1)}% of height` : null;

  return (
    <div
      className={[
        'rounded-xl border p-4 transition-all duration-200 hover:scale-[1.01]',
        c.bg,
        c.border,
      ].join(' ')}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div
            className={[
              'w-8 h-8 rounded-lg flex items-center justify-center',
              c.bg,
              c.text,
            ].join(' ')}
          >
            {icon}
          </div>
          <span className="text-slate-300 text-sm font-medium">{label}</span>
        </div>

        {/* Low-confidence badge */}
        {lowConfidence && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-medium">
            <svg
              className="w-3 h-3"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
              />
            </svg>
            Low confidence
          </span>
        )}
      </div>

      {/* Value */}
      <div className="mb-3">
        <p className={['text-2xl font-bold tracking-tight', c.text].join(' ')}>
          {formattedValue}
        </p>
        {formattedPct && (
          <p className="text-slate-500 text-xs mt-0.5">{formattedPct}</p>
        )}
      </div>

      {/* Progress bar representing percentage of body height */}
      {percentage !== null && (
        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className={['h-full rounded-full transition-all duration-700', c.bar].join(' ')}
            style={{ width: `${Math.min(percentage, 100)}%` }}
          />
        </div>
      )}

      {/* No value state */}
      {valueReal === null && (
        <p className="text-slate-600 text-xs mt-1">Landmark not detected</p>
      )}
    </div>
  );
}
