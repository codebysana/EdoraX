"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { TeachIcon } from "@/components/teach/teach-icons";
import { Input } from "@/components/ui/input";
import { teachActionClass } from "@/components/teach/course-page-header";
import { createCourseCoupon, setCourseCouponActive, type CourseCouponRow } from "@/server/actions/course-coupons";

export function CourseCouponsPanel({ courseId, courseSlug, coupons }: { courseId: string; courseSlug: string; coupons: CourseCouponRow[] }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [percentOff, setPercentOff] = useState("100");
  const [maxRedemptions, setMaxRedemptions] = useState("10");
  const [expiresAt, setExpiresAt] = useState("");
  const [autoApply, setAutoApply] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  return (
    <section id="course-coupons" className="scroll-mt-24 space-y-5 rounded-xl border border-border bg-card p-5" aria-label="Course discount coupons">
      <form
        className="grid gap-3.5 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setMessage("");
          const result = await createCourseCoupon({
            courseId,
            courseSlug,
            code: code || null,
            label,
            percentOff: Number(percentOff),
            maxRedemptions: Number(maxRedemptions),
            expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
            autoApply,
          });
          setBusy(false);
          if (!result.ok) {
            setMessage(result.errors.join(" "));
            return;
          }
          setCode("");
          setLabel("");
          setExpiresAt("");
          setMessage(autoApply ? "Discount created. It will apply automatically at checkout." : "Coupon created. Share the code with the learner.");
          router.refresh();
        }}
      >
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Coupon code
          <Input minLength={3} maxLength={32} value={code} onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} placeholder={autoApply ? "Optional code" : "WELCOME100"} className="h-9 bg-background text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Label
          <Input required maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Early learner" className="h-9 bg-background text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Discount percentage
          <Input required type="number" min={1} max={100} step={1} value={percentOff} onChange={(event) => setPercentOff(event.target.value)} className="h-9 bg-background text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Redemption limit
          <Input required type="number" min={1} max={10000} value={maxRedemptions} onChange={(event) => setMaxRedemptions(event.target.value)} className="h-9 bg-background text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
          Expires on (optional)
          <Input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="h-9 bg-background text-sm" />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-foreground">
          <input type="checkbox" checked={autoApply} onChange={(event) => setAutoApply(event.target.checked)} className="size-4 accent-primary" />
          Automatically apply at checkout
        </label>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className={teachActionClass("primary")}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : <TeachIcon name="coupon" />}
            Create coupon
          </button>
        </div>
      </form>
      {message ? <p role="status" className="text-xs text-muted-foreground">{message}</p> : null}
      <div className="divide-y divide-border rounded-lg border border-border">
        {coupons.length ? (
          coupons.map((coupon) => (
            <div key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {coupon.code ?? "Automatic discount"}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {coupon.percentOff}% off · {coupon.label}
                    {coupon.autoApply ? " · Auto-applied" : ""}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {coupon.redemptionCount}/{coupon.maxRedemptions} used · {coupon.remaining} left
                  {coupon.expiresAt ? ` · expires ${new Date(coupon.expiresAt).toLocaleDateString()}` : ""} · {coupon.active ? "Active" : "Paused"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {coupon.code ? (
                  <button
                    type="button"
                    className={teachActionClass("secondary", "h-8 px-2.5 text-xs")}
                    onClick={async () => {
                      await navigator.clipboard.writeText(coupon.code!);
                      setMessage("Coupon code copied.");
                    }}
                  >
                    <TeachIcon name="copy" className="size-3.5" /> Copy
                  </button>
                ) : null}
                <button
                  type="button"
                  className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  onClick={async () => {
                    const result = await setCourseCouponActive({ courseId, courseSlug, couponId: coupon.id, active: !coupon.active });
                    setMessage(result.ok ? `Coupon ${coupon.active ? "paused" : "activated"}.` : result.errors.join(" "));
                    if (result.ok) router.refresh();
                  }}
                >
                  {coupon.active ? "Pause" : "Activate"}
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="px-3.5 py-3 text-sm text-muted-foreground">No coupons yet.</p>
        )}
      </div>
    </section>
  );
}
