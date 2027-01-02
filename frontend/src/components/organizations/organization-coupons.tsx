"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OrganizationDetail } from "@/shared/api/organizations";
import { ProportionalFillRow, StatusSwatch } from "./company-dashboard-primitives";

type CouponRow = {
  id: string;
  label: string;
  code: string | null;
  percentOff: number;
  maxRedemptions: number;
  redemptionCount: number;
  remaining: number;
  maxSpendCents: number | null;
  spentCents: number;
  active: boolean;
  expiresAt: string | null;
  course: { title: string } | null;
};

export function OrganizationCoupons({ detail }: { detail: OrganizationDetail }) {
  const [label, setLabel] = useState("");
  const [code, setCode] = useState("");
  const [percentOff, setPercentOff] = useState("100");
  const [maxRedemptions, setMaxRedemptions] = useState("25");
  const [maxSpendDollars, setMaxSpendDollars] = useState("500");
  const [rows, setRows] = useState<CouponRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const base = `/api/v1/organizations/${encodeURIComponent(detail.id)}/coupons`;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setRows(await apiFetch<CouponRow[]>(base));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load coupons.");
    } finally {
      setRefreshing(false);
    }
  }, [base]);

  useEffect(() => {
    let active = true;
    apiFetch<CouponRow[]>(base)
      .then((data) => {
        if (active) {
          setRows(data);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not load coupons.");
          setRows([]);
        }
      });
    return () => {
      active = false;
    };
  }, [base]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch(base, {
        method: "POST",
        json: {
          label: label.trim(),
          code: code.trim() || null,
          percentOff: Number(percentOff),
          maxRedemptions: Number(maxRedemptions),
          maxSpendCents: Math.round(Number(maxSpendDollars) * 100),
        },
      });
      setLabel("");
      setCode("");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create coupon.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Create coupon form */}
      <form
        onSubmit={(event) => void create(event)}
        className="flex flex-col rounded-xl border border-border bg-card p-5 lg:col-span-5"
      >
        <div className="border-b border-border pb-3.5">
          <h3 className="text-sm font-semibold text-foreground">Create learner coupon</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Issue capped discount codes funded by your organization balance.
          </p>
        </div>

        <div className="mt-4 space-y-3.5 flex-1">
          <div className="space-y-1.5">
            <Label htmlFor="coupon-label" className="text-xs font-medium text-muted-foreground">
              Coupon name
            </Label>
            <Input
              id="coupon-label"
              placeholder="e.g. Q1 Engineering Upskilling"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="coupon-code" className="text-xs font-medium text-muted-foreground">
              Code (optional — auto-generated if blank)
            </Label>
            <Input
              id="coupon-code"
              placeholder="ACME2027"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="coupon-percent" className="text-xs font-medium text-muted-foreground">
                Discount %
              </Label>
              <Input
                id="coupon-percent"
                type="number"
                min={1}
                max={100}
                value={percentOff}
                onChange={(e) => setPercentOff(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-redemptions" className="text-xs font-medium text-muted-foreground">
                Max uses
              </Label>
              <Input
                id="coupon-redemptions"
                type="number"
                min={1}
                value={maxRedemptions}
                onChange={(e) => setMaxRedemptions(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="coupon-spend" className="text-xs font-medium text-muted-foreground">
                Cap (USD)
              </Label>
              <Input
                id="coupon-spend"
                type="number"
                min={1}
                step="0.01"
                value={maxSpendDollars}
                onChange={(e) => setMaxSpendDollars(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
        </div>

        <div className="mt-5">
          <Button type="submit" className="w-full" disabled={busy || label.trim().length < 2}>
            {busy ? "Creating coupon…" : "Create coupon"}
          </Button>
        </div>
      </form>

      {/* Active & historical coupons list */}
      <section aria-label="Issued organization coupons" className="flex flex-col rounded-xl border border-border bg-card p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3.5">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Issued coupons</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Track redemption counts and spend caps across active codes.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={refreshing}
            onClick={() => void refresh()}
          >
            <RefreshCw className={`mr-1 size-3 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
            Refresh
          </Button>
        </div>

        {rows === null ? (
          <div className="mt-4 space-y-2.5" aria-busy="true">
            <div className="h-14 rounded-md bg-muted/50" />
            <div className="h-14 rounded-md bg-muted/50" />
          </div>
        ) : rows.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {rows.map((row) => {
              const pct = row.maxRedemptions > 0
                ? Math.round((row.redemptionCount / row.maxRedemptions) * 100)
                : 0;
              return (
                <li key={row.id}>
                  <ProportionalFillRow percent={pct} tone={row.active ? "cobalt" : "warm"}>
                    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusSwatch tone={row.active ? "ok" : "neutral"} />
                          <span className="truncate text-sm font-medium text-foreground">{row.label}</span>
                          {row.code ? (
                            <code className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                              {row.code}
                            </code>
                          ) : null}
                        </div>
                        <p className="mt-0.5 pl-4 text-xs text-muted-foreground">
                          {row.percentOff}% off · {row.course?.title ?? "Any eligible course"}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-xs font-semibold text-foreground">
                          {row.redemptionCount} / {row.maxRedemptions} used
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          ${(row.spentCents / 100).toFixed(2)} / ${((row.maxSpendCents ?? 0) / 100).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </ProportionalFillRow>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <p className="text-sm font-medium text-foreground">No coupons created yet</p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
              Create your first coupon on the left to let employees enroll with a capped organization discount.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
