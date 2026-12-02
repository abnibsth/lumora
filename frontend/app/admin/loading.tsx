export default function AdminLoading() {
  return (
    <div
      className="space-y-4 px-6 py-6 lg:px-8"
      aria-busy="true"
      aria-label="Memuat data dashboard"
    >
      {/* Header skeleton */}
      <div className="space-y-2">
        <div className="h-7 w-40 animate-pulse rounded-md bg-[#E3E7E2]" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#E3E7E2]" />
      </div>

      {/* 4 KPI Cards skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-lg border border-[#E3E7E2] bg-white p-4 sm:p-5"
          >
            <div className="h-3.5 w-28 animate-pulse rounded bg-[#F1F4F0]" />
            <div className="mt-3 h-8 w-16 animate-pulse rounded bg-[#F1F4F0]" />
            <div className="mt-2.5 h-3 w-36 animate-pulse rounded bg-[#F1F4F0]" />
          </div>
        ))}
      </div>

      {/* Operational queue bar skeleton */}
      <div className="flex items-center justify-between gap-4 rounded-lg border border-[#E3E7E2] bg-white px-5 py-4">
        <div className="space-y-1.5">
          <div className="h-4 w-56 animate-pulse rounded bg-[#F1F4F0]" />
          <div className="h-3 w-80 max-w-full animate-pulse rounded bg-[#F1F4F0]" />
        </div>
        <div className="h-9 w-32 shrink-0 animate-pulse rounded-lg bg-[#F1F4F0]" />
      </div>

      {/* Chart & Table skeleton */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5 xl:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5">
              <div className="h-4 w-44 animate-pulse rounded bg-[#F1F4F0]" />
              <div className="h-3 w-36 animate-pulse rounded bg-[#F1F4F0]" />
            </div>
            <div className="h-6 w-12 animate-pulse rounded bg-[#F1F4F0]" />
          </div>
          <div className="mt-4 h-48 animate-pulse rounded-md bg-[#F1F4F0]" />
        </div>
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1.5">
              <div className="h-4 w-40 animate-pulse rounded bg-[#F1F4F0]" />
              <div className="h-3 w-52 animate-pulse rounded bg-[#F1F4F0]" />
            </div>
            <div className="h-8 w-24 animate-pulse rounded-md bg-[#F1F4F0]" />
          </div>
          <div className="mt-4 space-y-2.5">
            {[0, 1, 2, 3, 4].map((j) => (
              <div
                key={j}
                className="h-10 animate-pulse rounded bg-[#F1F4F0]"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
