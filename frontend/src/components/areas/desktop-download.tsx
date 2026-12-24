"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronDown, Download, MonitorDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface DesktopDownloadOption {
  id: string;
  platform: "darwin" | "win32" | "linux";
  label: string;
  url: string;
  version: string | null;
}

/** The system of this browser. "phone" cannot run the app, and null means it cannot be told. */
function detectPlatform(): DesktopDownloadOption["platform"] | "phone" | null {
  const agent = navigator.userAgent;
  if (/android|iphone|ipad|ipod/i.test(agent)) return "phone";
  // An iPad asks for desktop pages and calls itself a Mac, but a Mac has no touch screen.
  if (/mac/i.test(agent)) return navigator.maxTouchPoints > 1 ? "phone" : "darwin";
  if (/windows/i.test(agent)) return "win32";
  if (/linux|x11/i.test(agent)) return "linux";
  return null;
}

const noSubscription = () => () => {};

const primaryClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 border-primary bg-primary px-5 text-base font-bold text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";
const secondaryClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 border-primary px-5 text-base font-bold text-primary outline-none transition-colors hover:bg-secondary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";

const LATER = "mailto:?subject=Edorax%20shell%20labs&body=Open%20this%20on%20a%20computer%3A%20https%3A%2F%2Fwww.edorax.com%2Flabs%2Fshell%23download";

/**
 * Download buttons for the Edorax desktop app. Each one opens its own file. The button for the
 * visitor's own system comes first. On a phone the app cannot run, so the labs in the browser and
 * a reminder by email take the place of the buttons.
 */
export function DesktopDownloadButtons({ options, className }: { options: DesktopDownloadOption[]; className?: string }) {
  // Known only in the browser, so the server and the first paint show every system the same way.
  const platform = useSyncExternalStore(noSubscription, detectPlatform, () => null);

  if (platform === "phone") {
    return (
      <div className={cn("space-y-3", className)} data-testid="desktop-download-phone">
        <p className="text-base text-foreground">The app runs on a computer, not on this device. You can do the labs in your browser instead.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/labs#shell" className={primaryClass}>
            See the browser labs
          </Link>
          <a href={LATER} className={secondaryClass}>
            Email me the link
          </a>
        </div>
      </div>
    );
  }

  const main = options.find((option) => option.platform === platform) ?? null;
  const others = options.filter((option) => option !== main);

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {main ? (
        <a href={main.url} className={primaryClass} data-testid="desktop-download-main">
          <Download className="size-4" aria-hidden />
          Download for {main.label}
        </a>
      ) : null}
      {others.map((option) => (
        <a key={option.id} href={option.url} className={secondaryClass}>
          <Download className="size-4" aria-hidden />
          {option.label}
        </a>
      ))}
    </div>
  );
}

/** What a computer needs, shown above the buttons so nobody downloads a file that cannot run. */
export function DesktopRequirements({ className }: { className?: string }) {
  return (
    <ul className={cn("list-disc space-y-1 pl-5 text-base text-foreground", className)}>
      <li>Windows, Linux, or a Mac with Apple silicon (M1 or newer). There is no version for Intel Macs.</li>
      <li>
        <a href="https://www.docker.com/products/docker-desktop/" target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline underline-offset-4">
          Docker Desktop
        </a>
        , installed and running.
      </li>
      <li>The app is an early release and is not signed yet, so your computer may show a warning the first time you open it.</li>
    </ul>
  );
}

/**
 * One small "Desktop app" button that opens a menu with a download for each system. For pages
 * where the desktop app is a second choice, such as a lab that already runs in the browser.
 * The visitor's own system comes first in the menu.
 */
export function DesktopDownloadMenu({ options, version, className }: { options: DesktopDownloadOption[]; version?: string | null; className?: string }) {
  // Known only in the browser, so the server and the first paint show the plain order.
  const platform = useSyncExternalStore(noSubscription, detectPlatform, () => null);

  const sorted = [...options].sort((a, b) => Number(b.platform === platform) - Number(a.platform === platform));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            data-testid="desktop-download-menu"
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border-2 border-primary px-4 text-base font-bold text-primary outline-none transition-colors hover:bg-secondary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
              className,
            )}
          />
        }
      >
        <MonitorDown className="size-4" aria-hidden />
        Desktop app
        <ChevronDown className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-sm font-normal text-muted-foreground">
            The same lab in Docker on your own computer. Free{version ? `, version ${version}` : ""}.
          </DropdownMenuLabel>
          {sorted.map((option) => (
            <DropdownMenuItem key={option.id} className="min-h-11 gap-2.5 py-2 text-base" render={<a href={option.url} />}>
              <Download className="size-4" aria-hidden />
              Download for {option.label}
              {option.platform === platform && <span className="ml-auto rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-bold text-primary">Your system</span>}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11 py-2 text-base" render={<Link href="/labs/shell#desktop" />}>
          How the app works
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
