import { Skeleton } from "@/components/ui/skeleton";
import { LabPageFrame } from "./lab-page-frame";

/**
 * The shape of a visual lab while it loads: title and purpose, then the board with its
 * top bar, components, canvas and tests. The sizes and the container steps (@2xl, @6xl)
 * are those of the board in packages/learning-ui/src/labs/HldBoard.tsx; keep them in step.
 */
export default function Loading() {
  return (
    <LabPageFrame>
      <div role="status" className="my-8">
        <span className="sr-only">Loading the lab</span>
        <div aria-hidden="true">
          <div className="mb-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-1.5 h-7 w-full max-w-md" />
            <Skeleton className="mt-1 h-7 w-3/5 sm:hidden" />
            <Skeleton className="mt-2.5 h-4 w-full max-w-3xl" />
            <Skeleton className="mt-2 h-4 w-full max-w-xl lg:hidden" />
            <Skeleton className="mt-2 h-4 w-2/3 sm:hidden" />
          </div>
          <div className="@container my-6 overflow-hidden rounded-[10px] border-[1.5px] border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-4 py-2">
              <Skeleton className="h-6 w-64 max-w-full" />
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-8 w-36" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-9 w-28" />
              </div>
            </div>
            <div className="grid grid-cols-1 @2xl:grid-cols-[224px_minmax(0,1fr)] @6xl:h-[680px] @6xl:grid-cols-[224px_minmax(420px,1fr)_370px]">
              <div className="overflow-hidden border-b border-border p-3 @2xl:border-b-0 @2xl:border-r">
                <div className="flex h-7 items-center">
                  <Skeleton className="h-4 w-24" />
                </div>
                <div className="mt-8 flex gap-3 overflow-hidden @2xl:block @2xl:space-y-2">
                  {Array.from({ length: 8 }, (_, i) => (
                    <Skeleton key={i} className="h-10 w-32 shrink-0 @2xl:w-full" />
                  ))}
                </div>
              </div>
              <div className="flex min-w-0 flex-col">
                <div className="flex h-[520px] flex-col items-center justify-center gap-9 bg-muted/30 @2xl:h-[580px] @6xl:h-auto @6xl:flex-1">
                  {Array.from({ length: 3 }, (_, i) => (
                    <Skeleton key={i} className="h-[104px] w-[176px]" />
                  ))}
                </div>
                <div className="h-[155px] space-y-3 border-t border-border px-3 py-2.5 @2xl:h-[117px]">
                  <Skeleton className="h-3 w-11/12" />
                  <Skeleton className="h-3 w-3/5" />
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <div className="hidden space-y-3 border-l border-border p-3.5 @6xl:block">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-28 w-full" />
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
                <Skeleton className="h-36 w-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </LabPageFrame>
  );
}
