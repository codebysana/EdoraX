"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import s from "./site-header.module.css";

// The one header of every public page: the home page, the marketing pages, the catalog, the labs,
// the tutors and the 404 page. Same items, same order, same names everywhere. On a phone the items
// move into a menu button.

const LINKS = [
  { href: "/catalog", label: "Courses" },
  { href: "/labs", label: "Labs" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/guides", label: "Guides" },
] as const;

/** Sign-in and sign-up bring the person back to the page they were on. The home page has nothing to return to. */
export function authHref(page: "login" | "signup", pathname: string, search = ""): string {
  return pathname === "/" ? `/${page}` : `/${page}?redirectTo=${encodeURIComponent(`${pathname}${search ? `?${search}` : ""}`)}`;
}

/** Null for a visitor. "unknown" while the page loads: then no account link shows, so none is wrong. */
type Account = { href: string; label: string } | "unknown" | null;
type AccountProps = { account: Account; returnHere: boolean; onPick?: () => void };

function AccountLinks({ account, returnHere, search, onPick }: AccountProps & { search: string }) {
  const here = usePathname() ?? "/";
  const pathname = returnHere ? here : "/";
  if (account === "unknown") return null;
  if (account) {
    return (
      <Link href={account.href} className={s.button} onClick={onPick}>
        {account.label}
      </Link>
    );
  }
  return (
    <>
      <Link href={authHref("login", pathname, search)} className={s.link} onClick={onPick}>
        Sign in
      </Link>
      <Link href={authHref("signup", pathname, search)} className={s.button} onClick={onPick}>
        Sign up free
      </Link>
    </>
  );
}

function AccountLinksWithSearch(props: AccountProps) {
  return <AccountLinks {...props} search={useSearchParams()?.toString() ?? ""} />;
}

/** The query string is only known in the browser on prebuilt pages, so those start with the path alone. */
function AccountArea(props: AccountProps) {
  return (
    <Suspense fallback={<AccountLinks {...props} search="" />}>
      <AccountLinksWithSearch {...props} />
    </Suspense>
  );
}

export function SiteHeader({
  account = null,
  returnHere = true,
  tone = "auto",
}: {
  /** Where a signed-in person goes instead of "Sign in". */
  account?: Account;
  /** False on a page nobody wants to come back to, such as the 404 page. */
  returnHere?: boolean;
  /** "light" for the marketing pages, which have no dark theme. */
  tone?: "auto" | "light";
}) {
  const pathname = usePathname() ?? "/";
  const [openOn, setOpenOn] = useState<string | null>(null);
  // Tied to the page it was opened on, so going somewhere else closes it.
  const open = openOn === pathname;
  const close = () => setOpenOn(null);
  const menuId = useId();
  const root = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = (onPick?: () => void) =>
    LINKS.map((link) => {
      const current = pathname === link.href || pathname.startsWith(`${link.href}/`);
      return (
        <Link key={link.href} href={link.href} className={s.link} aria-current={current ? "page" : undefined} onClick={onPick}>
          {link.label}
        </Link>
      );
    });

  return (
    <header ref={root} className={s.header} data-site-header data-tone={tone}>
      <a href="#main-content" className={s.skip}>
        Skip to the main content
      </a>
      <div className={s.row}>
        <Link href="/" aria-label="Edorax home" className={s.logo} onClick={close}>
          <Wordmark tone={tone} height={28} />
        </Link>
        <nav aria-label="Main" className={s.wide}>
          {items()}
          <AccountArea account={account} returnHere={returnHere} />
        </nav>
        <button ref={toggle} type="button" className={s.toggle} aria-expanded={open} aria-controls={menuId} onClick={() => setOpenOn(open ? null : pathname)}>
          {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          Menu
        </button>
      </div>
      <nav id={menuId} aria-label="Main menu" className={s.panel} hidden={!open}>
        {items(close)}
        <AccountArea account={account} returnHere={returnHere} onPick={close} />
      </nav>
    </header>
  );
}
