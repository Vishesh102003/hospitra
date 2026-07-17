import { FilledIcon } from './FilledIcon';

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-2xl bg-gradient-to-r from-slate-100/80 via-primary-50 to-slate-100/80 bg-[length:200%_100%] ${className}`} style={{ animation: 'shimmer 1.6s linear infinite' }} />;
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="rounded-2xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-sm shadow-glass p-5 space-y-3">
      <Skeleton className="h-5 w-2/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-3 ${i === lines - 1 ? 'w-1/2' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }) {
  return (
    <div className="rounded-3xl border border-dashed border-primary-200 bg-white/60 backdrop-blur-sm p-10 text-center">
      <div className="mb-3 flex justify-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-500 ring-1 ring-primary-200/60">
          {icon ? (
            <FilledIcon name={icon} className="h-7 w-7" />
          ) : (
            <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
            </svg>
          )}
        </span>
      </div>
      <h3 className="font-bold text-primary-900 text-lg">{title}</h3>
      {hint && <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
