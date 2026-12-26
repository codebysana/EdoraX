"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { LEARN_TABS, activeLearnTab, showLearnTabs } from "@/lib/learn-tabs";
import { cn } from "@/lib/utils";

/** The tabs under the phone's Learn button. On a computer the sidebar already lists every area. */
export function LearnTabs({ pathname }: { pathname: string }) {
  const currentRef = useRef<HTMLAnchorElement>(null);
  const current = activeLearnTab(pathname);

  // The row is wider than a small phone, so bring the current tab into view.
  useEffect(() => {
    const tab = currentRef.current;
    const row = tab?.closest("nav");
    if (tab && row) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  if (!showLearnTabs(pathname)) return null;
  return (
    <nav aria-label="Learn" className="relative overflow-x-auto border-b border-border bg-card [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
      <ul className="flex min-w-max px-2">
        {LEARN_TABS.map((tab) => {
          const active = tab.href === current?.href;
          return (
            <li key={tab.href}>
              <Link
                ref={active ? currentRef : undefined}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 items-center whitespace-nowrap border-b-2 px-3 text-[15px] outline-none focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-focus",
                  active ? "border-primary font-bold text-primary" : "border-transparent font-medium text-muted-foreground"
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
