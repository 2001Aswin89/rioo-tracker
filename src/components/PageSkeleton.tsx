/** Grey placeholder shown for the split second while live data loads. */
export function PageSkeleton({ bare = false }: { bare?: boolean }) {
  const block = "animate-pulse rounded-2xl bg-line/60";
  return (
    <div aria-busy="true" aria-label="Loading">
      {bare ? null : <div className="h-[57px] border-b border-line bg-card" />}
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <div className={`${block} h-8 w-64`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`${block} h-28`} />
          ))}
        </div>
        <div className={`${block} h-72`} />
      </div>
    </div>
  );
}
