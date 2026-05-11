export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-2xl bg-gradient-to-r from-slate-100 via-primary-50 to-slate-100 bg-[length:200%_100%] ${className}`} style={{ animation: 'shimmer 1.6s linear infinite' }} />;
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
      <Skeleton className="h-5 w-2/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-3 ${i === lines - 1 ? 'w-1/2' : 'w-full'}`} />
      ))}
    </div>
  );
}

export function EmptyState({ icon = '🗂️', title, hint, action }) {
  return (
    <div className="rounded-3xl border border-dashed border-primary-200 bg-primary-50/60 p-10 text-center">
      <div className="text-4xl mb-3">{icon}</div>
      <h3 className="font-bold text-primary-900 text-lg">{title}</h3>
      {hint && <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
