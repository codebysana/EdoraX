"use client";

import { useState } from "react";
import { ArrowUpRight, Check, CreditCard, ShieldCheck, Ticket } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { OrganizationDetail } from "@/shared/api/organizations";
import type { ClassCourseRef } from "@/shared/api/classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OrganizationCoupons } from "@/components/organizations/organization-coupons";
import { StatusSwatch, UnderlineTabBar } from "./company-dashboard-primitives";

type BillingTab = "purchase" | "coupons" | "profile";

const CREDIT_PRESETS = [
  { credits: 5000, label: "$50", sub: "5,000 credits", badge: null },
  { credits: 25000, label: "$250", sub: "25,000 credits", badge: null },
  { credits: 50000, label: "$475", sub: "50,000 credits", badge: "5% off" },
  { credits: 200000, label: "$1,800", sub: "200,000 credits", badge: "10% off" },
] as const;

const SEAT_PRESETS = [
  { seats: 5, label: "5 seats", badge: null },
  { seats: 20, label: "20 seats", badge: null },
  { seats: 50, label: "50 seats", badge: "5% off" },
  { seats: 200, label: "200 seats", badge: "10% off" },
] as const;

function creditDiscountRate(credits: number): number {
  if (credits >= 500000) return 0.15;
  if (credits >= 200000) return 0.1;
  if (credits >= 50000) return 0.05;
  return 0;
}

function seatDiscountRate(seats: number): number {
  if (seats >= 500) return 0.15;
  if (seats >= 200) return 0.1;
  if (seats >= 50) return 0.05;
  return 0;
}

function formatMoney(cents: number, currency = "USD"): string {
  const amount = cents / 100;
  if (currency === "USD") {
    return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const SELECT_CLASS =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

export function OrganizationBilling({ detail, courses }: { detail: OrganizationDetail; courses: ClassCourseRef[] }) {
  const { transition } = useMotionTokens();
  const [tab, setTab] = useState<BillingTab>("purchase");
  const [credits, setCredits] = useState("5000");
  const [billingEmail, setBillingEmail] = useState(detail.billingEmail ?? "");
  const [purchaseOrder, setPurchaseOrder] = useState(detail.purchaseOrder ?? "");
  const [creditBusy, setCreditBusy] = useState(false);
  const [seatBusy, setSeatBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [billingSaved, setBillingSaved] = useState(false);

  const paidCourses = courses.filter((course) => course.pricingType === "PAID" && !course.organizationId);
  const [seatCourseId, setSeatCourseId] = useState(paidCourses[0]?.id ?? "");
  const [seats, setSeats] = useState("5");
  const [error, setError] = useState<string | null>(null);

  const parsedCredits = Math.max(0, Number(credits) || 0);
  const creditDiscount = creditDiscountRate(parsedCredits);
  const creditTotalCents = Math.round(parsedCredits * (1 - creditDiscount));

  const selectedCourse = paidCourses.find((course) => course.id === seatCourseId) ?? paidCourses[0] ?? null;
  const parsedSeats = Math.max(0, Math.floor(Number(seats) || 0));
  const seatUnitCents = selectedCourse?.priceCents ?? 0;
  const seatDiscount = seatDiscountRate(parsedSeats);
  const seatSubtotalCents = parsedSeats * seatUnitCents;
  const seatTotalCents = Math.round(seatSubtotalCents * (1 - seatDiscount));

  const totalSpentCents = detail.creditPurchases
    .filter((p) => p.status === "PAID" || p.status === "SUCCEEDED" || p.status === "COMPLETED")
    .reduce((sum, p) => sum + p.amountCents, 0);

  async function checkout() {
    setCreditBusy(true);
    setError(null);
    try {
      const result = await apiFetch<{ url: string }>(
        `/api/v1/organizations/${encodeURIComponent(detail.id)}/billing/credits/checkout`,
        { method: "POST", json: { credits: Number(credits) } },
      );
      window.location.assign(result.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start checkout.");
      setCreditBusy(false);
    }
  }

  async function buySeats() {
    setSeatBusy(true);
    setError(null);
    try {
      const result = await apiFetch<{ url: string }>(
        `/api/v1/organizations/${encodeURIComponent(detail.id)}/billing/seats/checkout`,
        { method: "POST", json: { courseId: seatCourseId, seats: Number(seats) } },
      );
      window.location.assign(result.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start seat checkout.");
      setSeatBusy(false);
    }
  }

  async function saveBilling(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setBillingSaved(false);
    try {
      await apiFetch<OrganizationDetail>(
        `/api/v1/organizations/${encodeURIComponent(detail.id)}/billing`,
        { method: "PATCH", json: { billingEmail: billingEmail.trim() || null, purchaseOrder: purchaseOrder.trim() || null } },
      );
      setBillingSaved(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save billing details.");
    } finally {
      setSaving(false);
    }
  }

  async function openBillingPortal() {
    setPortalBusy(true);
    setError(null);
    try {
      const result = await apiFetch<{ url: string }>(
        `/api/v1/organizations/${encodeURIComponent(detail.id)}/billing/portal`,
        { method: "POST" },
      );
      window.location.assign(result.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open invoices and receipts.");
      setPortalBusy(false);
    }
  }

  return (
    <ReducedMotionConfig>
      <div className="space-y-6">
        {/* Compact utility header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Billing & seats</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden />
              Card payments via Polar
            </span>
          </div>
          <Button type="button" variant="outline" size="sm" disabled={portalBusy} onClick={openBillingPortal}>
            {portalBusy ? "Opening portal…" : "Invoices & receipts"}
            <ArrowUpRight className="ml-1 size-3.5" aria-hidden />
          </Button>
        </div>

        {/* Unified 4-column hairline summary strip */}
        <section
          aria-label="Billing overview"
          className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-4"
        >
          <div className="border-b border-r border-border px-5 py-4 lg:border-b-0">
            <span className="text-xs font-medium text-muted-foreground">Credit balance</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {detail.creditBalance.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {formatMoney(detail.creditBalance)} value · 1 credit = 1¢
            </p>
          </div>
          <div className="border-b border-border px-5 py-4 lg:border-b-0 lg:border-r">
            <span className="text-xs font-medium text-muted-foreground">Billing email</span>
            <p className="mt-1.5 truncate text-base font-semibold text-foreground sm:text-lg">
              {billingEmail || "Not set"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Receives receipts & invoices</p>
          </div>
          <div className="border-r border-border px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">PO reference</span>
            <p className="mt-1.5 truncate text-base font-semibold text-foreground sm:text-lg">
              {purchaseOrder || "None"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Printed on invoice records</p>
          </div>
          <div className="px-5 py-4">
            <span className="text-xs font-medium text-muted-foreground">Orders recorded</span>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
              {detail.creditPurchases.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {totalSpentCents > 0 ? `${formatMoney(totalSpentCents)} total paid` : "No card orders yet"}
            </p>
          </div>
        </section>

        {error ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Clean underline sub-navigation separating purchases, coupons, and billing profile */}
        <UnderlineTabBar
          id="organization-billing-tabs"
          label="Billing sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: "purchase", label: "Credits & seats" },
            { value: "coupons", label: "Coupons" },
            { value: "profile", label: "Billing profile & history", count: detail.creditPurchases.length || undefined },
          ]}
        />

        <AnimatePresence mode="wait" initial={false}>
          {tab === "purchase" ? (
            <motion.div
              key="purchase"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
              className="grid gap-6 lg:grid-cols-2"
            >
              {/* Card 1: Buy credits */}
              <section aria-label="Add organization credits" className="flex flex-col rounded-xl border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Add organization credits</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Prepaid balance for team enrollments and learner coupons. Volume discounts start at 50,000 credits.
                    </p>
                  </div>
                  <CreditCard className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </div>

                <div className="mt-4 space-y-4 flex-1">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {CREDIT_PRESETS.map((preset) => {
                      const active = parsedCredits === preset.credits;
                      return (
                        <button
                          key={preset.credits}
                          type="button"
                          onClick={() => setCredits(String(preset.credits))}
                          className={cn(
                            "rounded-lg border px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "border-primary bg-secondary/70 text-foreground"
                              : "border-border bg-background text-foreground hover:bg-muted/40",
                          )}
                        >
                          <span className="block text-sm font-semibold tabular-nums">{preset.label}</span>
                          <span className="block text-[11px] text-muted-foreground tabular-nums">
                            {preset.badge ? <span className="font-medium text-ok">{preset.badge}</span> : preset.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="billing-credits-input" className="text-xs font-medium text-muted-foreground">
                      Credits to add (min 5,000)
                    </Label>
                    <Input
                      id="billing-credits-input"
                      type="number"
                      min={5000}
                      max={1000000}
                      step={1000}
                      value={credits}
                      onChange={(event) => setCredits(event.target.value)}
                      className="tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>Credits added</span>
                      <span className="font-medium tabular-nums text-foreground">
                        {parsedCredits.toLocaleString()} credits
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>Volume discount</span>
                      <span className={cn("font-medium tabular-nums", creditDiscount > 0 ? "text-ok" : "text-muted-foreground")}>
                        {creditDiscount > 0 ? `${Math.round(creditDiscount * 100)}% off` : "None (5% at 50k)"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                      <span>Estimated total</span>
                      <span className="tabular-nums">{formatMoney(creditTotalCents)} USD</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5">
                  <Button
                    type="button"
                    className="w-full"
                    disabled={creditBusy || seatBusy || parsedCredits < 5000}
                    onClick={checkout}
                  >
                    {creditBusy ? "Opening Polar checkout…" : `Buy ${parsedCredits.toLocaleString()} credits`}
                  </Button>
                </div>
              </section>

              {/* Card 2: Buy seats for individual mentor courses */}
              <section aria-label="Buy course seats" className="flex flex-col rounded-xl border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Buy course seats</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Reserve seats for external paid courses. Volume discounts: 5% at 50, 10% at 200, 15% at 500 seats.
                    </p>
                  </div>
                  <Ticket className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </div>

                {paidCourses.length > 0 ? (
                  <>
                    <div className="mt-4 space-y-4 flex-1">
                      <div className="space-y-1.5">
                        <Label htmlFor="billing-seat-course" className="text-xs font-medium text-muted-foreground">
                          Course
                        </Label>
                        <select
                          id="billing-seat-course"
                          aria-label="Course"
                          className={SELECT_CLASS}
                          value={seatCourseId}
                          onChange={(e) => setSeatCourseId(e.target.value)}
                        >
                          {paidCourses.map((course) => (
                            <option key={course.id} value={course.id}>
                              {course.title} · {formatMoney(course.priceCents ?? 0, course.currency)} / seat
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {SEAT_PRESETS.map((preset) => {
                          const active = parsedSeats === preset.seats;
                          return (
                            <button
                              key={preset.seats}
                              type="button"
                              onClick={() => setSeats(String(preset.seats))}
                              className={cn(
                                "rounded-lg border px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                active
                                  ? "border-primary bg-secondary/70 text-foreground"
                                  : "border-border bg-background text-foreground hover:bg-muted/40",
                              )}
                            >
                              <span className="block text-xs font-semibold tabular-nums">{preset.label}</span>
                              <span className="block text-[11px] text-muted-foreground">
                                {preset.badge ? <span className="font-medium text-ok">{preset.badge}</span> : "Standard"}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="billing-seat-count" className="text-xs font-medium text-muted-foreground">
                          Number of seats
                        </Label>
                        <Input
                          id="billing-seat-count"
                          aria-label="Number of seats"
                          type="number"
                          min={1}
                          max={10000}
                          value={seats}
                          onChange={(e) => setSeats(e.target.value)}
                          className="tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Unit price</span>
                          <span className="font-medium tabular-nums text-foreground">
                            {formatMoney(seatUnitCents, selectedCourse?.currency)} × {parsedSeats}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Volume discount</span>
                          <span className={cn("font-medium tabular-nums", seatDiscount > 0 ? "text-ok" : "text-muted-foreground")}>
                            {seatDiscount > 0 ? `${Math.round(seatDiscount * 100)}% off` : "None (5% at 50 seats)"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                          <span>Estimated total</span>
                          <span className="tabular-nums">
                            {formatMoney(seatTotalCents, selectedCourse?.currency)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        disabled={seatBusy || creditBusy || !seatCourseId || parsedSeats < 1}
                        onClick={buySeats}
                      >
                        {seatBusy ? "Opening Polar checkout…" : `Buy ${parsedSeats} ${parsedSeats === 1 ? "seat" : "seats"}`}
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border p-6 text-center">
                    <p className="text-sm font-medium text-foreground">No external paid courses available</p>
                    <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
                      Organization-owned courses are managed directly in the Courses tab without seat checkout.
                    </p>
                  </div>
                )}
              </section>
            </motion.div>
          ) : tab === "coupons" ? (
            <motion.div
              key="coupons"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
            >
              <OrganizationCoupons detail={detail} />
            </motion.div>
          ) : (
            <motion.div
              key="profile"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition.fade}
              className="space-y-6"
            >
              {/* Billing details form */}
              <form
                onSubmit={(event) => void saveBilling(event)}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="border-b border-border pb-3.5">
                  <h3 className="text-sm font-semibold text-foreground">Invoice & billing details</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Set the finance contact and optional purchase order reference shown on Polar receipts.
                  </p>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="billing-email" className="text-xs font-medium text-muted-foreground">
                      Billing email
                    </Label>
                    <Input
                      id="billing-email"
                      aria-label="Billing email"
                      type="email"
                      value={billingEmail}
                      onChange={(event) => {
                        setBillingEmail(event.target.value);
                        setBillingSaved(false);
                      }}
                      placeholder="billing@company.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="billing-po" className="text-xs font-medium text-muted-foreground">
                      Purchase order reference
                    </Label>
                    <Input
                      id="billing-po"
                      aria-label="Purchase order"
                      value={purchaseOrder}
                      onChange={(event) => {
                        setPurchaseOrder(event.target.value);
                        setBillingSaved(false);
                      }}
                      placeholder="Optional (e.g. PO-2027-042)"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Saving…" : "Save billing details"}
                  </Button>
                  {billingSaved ? (
                    <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-ok">
                      <Check className="size-3.5" aria-hidden /> Billing details saved
                    </span>
                  ) : null}
                </div>
              </form>

              {/* Recent purchases table */}
              <section aria-label="Recent purchases" className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-3.5">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Purchase history</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Credit top-ups and seat orders processed for {detail.name}.
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="xs" disabled={portalBusy} onClick={openBillingPortal}>
                    Polar portal <ArrowUpRight className="ml-1 size-3" aria-hidden />
                  </Button>
                </div>

                {detail.creditPurchases.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead className="border-b border-border bg-muted/35 text-xs font-medium text-muted-foreground">
                        <tr>
                          <th className="px-5 py-2.5 font-medium">Item</th>
                          <th className="px-5 py-2.5 font-medium">Date</th>
                          <th className="px-5 py-2.5 font-medium">Status</th>
                          <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detail.creditPurchases.map((purchase) => {
                          const ok = purchase.status === "PAID" || purchase.status === "SUCCEEDED" || purchase.status === "COMPLETED";
                          const failed = purchase.status === "FAILED" || purchase.status === "REFUNDED";
                          return (
                            <tr key={purchase.id} className="transition-colors hover:bg-muted/25">
                              <td className="px-5 py-3 font-medium text-foreground">
                                {purchase.kind === "SEATS"
                                  ? `${purchase.seatQuantity ?? 0} course seats`
                                  : `${purchase.credits.toLocaleString()} organization credits`}
                              </td>
                              <td className="px-5 py-3 text-xs tabular-nums text-muted-foreground">
                                {new Date(purchase.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-5 py-3 text-xs font-medium">
                                <span className="inline-flex items-center gap-1.5">
                                  <StatusSwatch tone={ok ? "ok" : failed ? "danger" : "neutral"} className="size-1.5" />
                                  {purchase.status}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-right font-semibold tabular-nums text-foreground">
                                {formatMoney(purchase.amountCents, purchase.currency)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-5 py-8 text-center text-xs text-muted-foreground">
                    No credit or seat purchases recorded yet.
                  </p>
                )}
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ReducedMotionConfig>
  );
}
