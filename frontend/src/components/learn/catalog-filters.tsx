"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { CATALOG_SORTS, type CatalogFilters } from "@/lib/catalog-filters";
import { cn } from "@/lib/utils";

const field = "h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";

function Choice({ name, label, value, options }: { name: string; label: string; value: string; options: ReadonlyArray<{ value: string; label: string }> }) {
  return (
    <label className="block space-y-1 text-sm font-medium text-muted-foreground">
      {label}
      <select name={name} defaultValue={value} className={field}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * The search and filters of the catalog. A plain GET form, so every result has its own address.
 * On a phone only the search shows, and the filters fold behind one button, so the first course
 * is close to the top of the screen.
 */
export function CatalogFilterForm({
  category,
  filters,
  topics,
  levels,
  clearHref,
}: {
  category?: string;
  filters: CatalogFilters;
  topics: { id: string; label: string }[];
  levels: string[];
  clearHref: string;
}) {
  const used = [filters.price, filters.level, filters.topic, filters.sort !== "recommended"].filter(Boolean).length;
  const [open, setOpen] = useState(false);

  return (
    <form action="/catalog" method="get" role="search" aria-label="Find courses" className="mt-5 rounded-xl border bg-card p-3 sm:p-4">
      {category ? <input type="hidden" name="category" value={category} /> : null}
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-3 size-5 text-muted-foreground" />
          <input type="search" name="q" defaultValue={filters.query} maxLength={120} aria-label="Search courses or topics" placeholder="Try AI, AWS or Docker" className={cn(field, "pl-10")} />
        </div>
        <button type="submit" className="h-11 shrink-0 rounded-md bg-primary px-4 text-base font-bold text-primary-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus">
          Search
        </button>
      </div>

      <button
        type="button"
        aria-expanded={open}
        aria-controls="catalog-filters"
        onClick={() => setOpen((value) => !value)}
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-input text-base font-bold outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus md:hidden"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        Filters{used > 0 ? ` (${used} on)` : ""}
        <ChevronDown aria-hidden className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>

      <div id="catalog-filters" className={cn("mt-3 gap-3 md:grid md:grid-cols-[repeat(4,minmax(0,1fr))_auto] md:items-end", open ? "grid" : "hidden")}>
        <Choice name="price" label="Price" value={filters.price ?? ""} options={[{ value: "", label: "Any price" }, { value: "free", label: "Free" }, { value: "paid", label: "Paid" }]} />
        <Choice name="level" label="Level" value={filters.level ?? ""} options={[{ value: "", label: "Any level" }, ...levels.map((level) => ({ value: level.toLowerCase(), label: level }))]} />
        <Choice name="topic" label="Topic" value={filters.topic ?? ""} options={[{ value: "", label: "All topics" }, ...topics.map((topic) => ({ value: topic.id, label: topic.label }))]} />
        <Choice name="sort" label="Order" value={filters.sort} options={CATALOG_SORTS} />
        <div className="flex gap-2">
          <button type="submit" className="h-11 flex-1 rounded-md border-2 border-primary px-4 text-base font-bold text-primary outline-none hover:bg-secondary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus">
            Apply
          </button>
          <Link href={clearHref} className="inline-flex h-11 items-center px-3 text-base font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:outline-3 focus-visible:outline-focus">
            Clear
          </Link>
        </div>
      </div>
    </form>
  );
}
