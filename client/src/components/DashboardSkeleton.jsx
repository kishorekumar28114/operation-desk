function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-5">
      <div className="h-4 w-28 rounded bg-slate-200" />
      <div className="mt-4 h-8 w-16 rounded bg-slate-200" />
      <div className="mt-3 h-3 w-24 rounded bg-slate-100" />
    </div>
  );
}

export default function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" role="status" className="space-y-7">
      <div className="h-8 w-52 animate-pulse rounded bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => <SkeletonCard key={index} />)}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        {Array.from({ length: 3 }, (_, index) => (
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" key={index} />
        ))}
      </div>
    </div>
  );
}
