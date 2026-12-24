import { Skeleton } from "@/components/ui/skeleton";

// What a public page shows while it loads. Each one has the shape of the real page, so nothing jumps
// when the page arrives. The header and footer around them come from the layout and stay in place.

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="status" className="mx-auto min-h-[80vh] w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

function Title() {
  return (
    <>
      <Skeleton className="h-10 w-64 max-w-full" />
      <Skeleton className="mt-4 h-5 w-full max-w-xl" />
    </>
  );
}

/** A title and a grid of cards: labs, audiobooks, all areas. */
export function AreaPlaceholder({ label = "Loading the page" }: { label?: string }) {
  return (
    <Frame label={label}>
      <Title />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    </Frame>
  );
}

/** The catalog: title, search box, category buttons, then course cards with a cover. */
export function CatalogPlaceholder() {
  return (
    <Frame label="Loading the courses">
      <Title />
      <Skeleton className="mt-5 h-[7.5rem] rounded-xl md:h-[9.25rem]" />
      <div className="mt-5 flex flex-wrap gap-2">
        {[80, 90, 180, 130].map((width) => (
          <Skeleton key={width} className="h-11" style={{ width }} />
        ))}
      </div>
      <Skeleton className="mt-10 h-8 w-32" />
      <div className="mt-11 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-lg border border-border">
            <Skeleton className="aspect-video rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-6 w-4/5" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** One course: the back link, then the box with the title, the facts, the button and the small cover. */
export function CoursePlaceholder() {
  return (
    <div role="status" className="mx-auto min-h-[80vh] w-full max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
      <span className="sr-only">Loading the course</span>
      <div aria-hidden="true">
        <Skeleton className="h-5 w-20" />
        <div className="mt-4 grid gap-6 rounded-2xl border bg-card p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] md:gap-10">
          <div>
            <Skeleton className="h-10 w-4/5" />
            <Skeleton className="mt-3 h-5 w-40" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
            <Skeleton className="mt-6 hidden h-10 w-36 sm:block" />
          </div>
          <Skeleton className="hidden aspect-video rounded-lg md:block" />
        </div>
        <Skeleton className="mt-6 h-40 rounded-2xl" />
      </div>
    </div>
  );
}
