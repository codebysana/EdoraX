"use client";

import { useState, useTransition } from "react";
import { TeachIcon } from "@/components/teach/teach-icons";
import { updateCourseCertificateTemplate } from "@/server/actions/modules";
import { CERTIFICATE_TEMPLATES, DEFAULT_CERTIFICATE_TEMPLATE, type CertificateTemplateId } from "@/shared/lib/certificates";
import { cn } from "@/lib/utils";

/** Lets the instructor pick the certificate design learners of this course receive. */
export function CourseCertificatePanel({ courseId, template }: { courseId: string; template: CertificateTemplateId }) {
  const [selected, setSelected] = useState<CertificateTemplateId>(template);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function choose(next: CertificateTemplateId) {
    if (next === selected || pending) return;
    const previous = selected;
    setSelected(next);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateCourseCertificateTemplate({ courseId, template: next });
      if (!result.ok) {
        setSelected(previous);
        setError(result.errors[0] ?? "Could not save the certificate design.");
        return;
      }
      setSaved(true);
    });
  }

  return (
    <section id="certificate" className="scroll-mt-24 rounded-xl border border-border bg-card p-5" aria-label="Certificate design">
      <div role="radiogroup" aria-label="Certificate design" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {CERTIFICATE_TEMPLATES.map((option) => {
          const active = option.id === selected;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => choose(option.id)}
              className={cn(
                "overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary ring-1 ring-primary" : "border-border hover:border-foreground/30"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/certificate-preview/${option.id}`} alt={`${option.label} design preview`} width={1536} height={1024} loading="lazy" className="block h-auto w-full border-b border-border bg-muted/30" />
              <span className="flex items-start justify-between gap-2.5 p-3">
                <span>
                  <span className="block text-[13px] font-semibold text-foreground">{option.label}{option.id === DEFAULT_CERTIFICATE_TEMPLATE ? " (default)" : ""}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{option.description}</span>
                </span>
                {active ? <TeachIcon name="check" className="mt-0.5 size-4 text-primary" /> : null}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Already issued certificates keep their original design. Overrides <code>certificate.template</code> in <code>course.yaml</code>.
      </p>

      <p role="status" aria-live="polite" className="mt-1.5 min-h-4 text-xs">
        {pending ? <span className="text-muted-foreground">Saving...</span> : error ? <span className="text-destructive">{error}</span> : saved ? <span className="text-ok">Saved. New certificates for this course use this design.</span> : null}
      </p>
    </section>
  );
}
