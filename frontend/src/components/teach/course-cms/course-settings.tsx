"use client";

import type { ChangeEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TeachIcon } from "@/components/teach/teach-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateCourseSettings } from "@/server/actions/modules";
import type { CourseSettingsInput, CourseSettingsView } from "@/shared/api/teach";
import { uploadCourseImage } from "@/lib/course-media-upload";
import { isSafeAssetUrl } from "@/shared/lib/asset-url";
import { COURSE_CATEGORY_INFO } from "@/lib/course-categories";
import { aiGradingModelLabel } from "@/shared/lib/ai-grading";
import { cn } from "@/lib/utils";

export type SettingsSection = "details" | "learning" | "pricing";

function settingsFromCourse(course: CourseSettingsView): CourseSettingsInput {
  return {
    title: course.title,
    description: course.description ?? "",
    coverUrl: course.coverUrl ?? "",
    projectGoal: course.projectGoal ?? "",
    difficulty: course.difficulty ?? "",
    estimatedHours: course.estimatedHours == null ? "" : String(course.estimatedHours),
    category: course.category,
    subcategory: course.subcategory ?? "",
    tags: course.tags,
    sequential: course.sequential,
    lockScope: course.lockScope,
    autoGradeOpenQuestions: course.autoGradeOpenQuestions,
    ...(course.hasVariants ? { variantAssignment: course.variantAssignment } : {}),
    pricingType: course.pricingType,
    priceDollars: course.pricingType === "PAID" && course.priceCents > 0 ? (course.priceCents / 100).toFixed(2) : "",
    currency: course.currency,
  };
}

function settingsFromForm(form: HTMLFormElement): CourseSettingsInput {
  const data = new FormData(form);
  const variantAssignment = data.get("variantAssignment");
  return {
    title: String(data.get("title") ?? ""),
    description: String(data.get("description") ?? ""),
    coverUrl: String(data.get("coverUrl") ?? ""),
    projectGoal: String(data.get("projectGoal") ?? ""),
    difficulty: String(data.get("difficulty") ?? ""),
    estimatedHours: String(data.get("estimatedHours") ?? ""),
    category: String(data.get("category") ?? "TECH"),
    subcategory: String(data.get("subcategory") ?? ""),
    tags: String(data.get("tags") ?? "").split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean),
    sequential: data.get("sequential") === "on",
    lockScope: data.get("lockScopeModule") === "on" ? "MODULE" : "COURSE",
    autoGradeOpenQuestions: data.get("autoGradeOpenQuestions") === "on",
    ...(variantAssignment === null ? {} : { variantAssignment: String(variantAssignment) }),
    pricingType: String(data.get("pricingType") ?? "FREE"),
    priceDollars: String(data.get("priceDollars") ?? ""),
    currency: String(data.get("currency") ?? "USD"),
  };
}

function sectionChanged(current: CourseSettingsInput, saved: CourseSettingsInput, section: SettingsSection): boolean {
  if (section === "details") return current.title !== saved.title || current.description !== saved.description || current.coverUrl !== saved.coverUrl;
  if (section === "learning") {
    return (
      current.projectGoal !== saved.projectGoal ||
      current.difficulty !== saved.difficulty ||
      current.estimatedHours !== saved.estimatedHours ||
      current.category !== saved.category ||
      current.subcategory !== saved.subcategory ||
      current.tags.join(",") !== saved.tags.join(",") ||
      current.sequential !== saved.sequential ||
      current.lockScope !== saved.lockScope ||
      current.autoGradeOpenQuestions !== saved.autoGradeOpenQuestions ||
      current.variantAssignment !== saved.variantAssignment
    );
  }
  return current.pricingType !== saved.pricingType || current.priceDollars !== saved.priceDollars || current.currency !== saved.currency;
}

function mergeSection(saved: CourseSettingsInput, current: CourseSettingsInput, section: SettingsSection): CourseSettingsInput {
  if (section === "details") return { ...saved, title: current.title, description: current.description, coverUrl: current.coverUrl };
  if (section === "learning") {
    return {
      ...saved,
      projectGoal: current.projectGoal,
      difficulty: current.difficulty,
      estimatedHours: current.estimatedHours,
      category: current.category,
      subcategory: current.subcategory,
      tags: current.tags,
      sequential: current.sequential,
      lockScope: current.lockScope,
      autoGradeOpenQuestions: current.autoGradeOpenQuestions,
      variantAssignment: current.variantAssignment,
    };
  }
  return { ...saved, pricingType: current.pricingType, priceDollars: current.priceDollars, currency: current.currency };
}

export type CourseSettingsDirty = Record<SettingsSection, boolean>;

/**
 * The course form rendered in clean two-column editorial split rows.
 * All three sections stay mounted so unsaved edits survive tab switches.
 */
export function CourseSettings({
  course,
  section,
  onDirtyChange,
}: {
  course: CourseSettingsView;
  section?: SettingsSection | null;
  onDirtyChange?: (dirty: CourseSettingsDirty) => void;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pricingType, setPricingType] = useState(course.pricingType);
  const [savingSection, setSavingSection] = useState<SettingsSection | null>(null);
  const [error, setError] = useState<{ section: SettingsSection; message: string } | null>(null);
  const [savedSection, setSavedSection] = useState<SettingsSection | null>(null);
  const [savedValues, setSavedValues] = useState(() => settingsFromCourse(course));
  const [currentValues, setCurrentValues] = useState(() => settingsFromCourse(course));
  const [coverUrl, setCoverUrl] = useState(course.coverUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const coverPreviewUrl = isSafeAssetUrl(coverUrl.trim()) ? coverUrl.trim() : null;

  const syncValues = useCallback(() => {
    if (formRef.current) setCurrentValues(settingsFromForm(formRef.current));
  }, []);

  useEffect(() => {
    syncValues();
  }, [coverUrl, pricingType, syncValues]);

  const detailsDirty = sectionChanged(currentValues, savedValues, "details");
  const learningDirty = sectionChanged(currentValues, savedValues, "learning");
  const pricingDirty = sectionChanged(currentValues, savedValues, "pricing");
  useEffect(() => {
    onDirtyChange?.({ details: detailsDirty, learning: learningDirty, pricing: pricingDirty });
  }, [detailsDirty, learningDirty, pricingDirty, onDirtyChange]);

  const rowClass = (name: SettingsSection) =>
    cn(
      "scroll-mt-24 grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8",
      section !== undefined && section !== name && "hidden"
    );

  async function uploadCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setSavedSection(null);
    try {
      setCoverUrl(await uploadCourseImage(course.id, "cover", file));
    } catch (cause) {
      setError({
        section: "details",
        message: cause instanceof Error ? cause.message : "Could not upload the image. Please try again.",
      });
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function save(target: SettingsSection) {
    if (savingSection || uploading || !formRef.current) return;
    const sectionId = target === "details" ? "course-details" : target === "learning" ? "learning-rules" : "pricing";
    const sectionElement = formRef.current.querySelector(`#${sectionId}`);
    const invalidField = Array.from(
      sectionElement?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        "input, textarea, select"
      ) ?? []
    ).find((field) => !field.checkValidity());
    if (invalidField) {
      invalidField.reportValidity();
      return;
    }
    const next = mergeSection(savedValues, settingsFromForm(formRef.current), target);
    if (next.coverUrl.trim() && !isSafeAssetUrl(next.coverUrl.trim())) {
      setError({ section: target, message: "Use a same-origin image path or HTTPS URL for the cover." });
      return;
    }
    setSavingSection(target);
    setError(null);
    setSavedSection(null);
    try {
      const result = await updateCourseSettings({
        courseId: course.id,
        ...next,
      });
      if (!result.ok) {
        setError({ section: target, message: result.errors.join(" ") });
        return;
      }
      setSavedValues(next);
      setSavedSection(target);
      router.refresh();
    } catch {
      setError({ section: target, message: "Could not save settings. Please try again." });
    } finally {
      setSavingSection(null);
    }
  }

  function footer(target: SettingsSection) {
    const dirty = sectionChanged(currentValues, savedValues, target);
    if (!dirty && savedSection !== target && error?.section !== target) return null;
    return (
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-muted/20 px-5 py-3">
        {error?.section === target ? (
          <p role="alert" className="mr-auto text-xs font-medium text-destructive">
            {error.message}
          </p>
        ) : null}
        {savedSection === target && !dirty && !error ? (
          <p role="status" className="mr-auto text-xs font-medium text-ok">
            Changes saved.
          </p>
        ) : null}
        {dirty && error?.section !== target ? (
          <p className="mr-auto text-xs text-muted-foreground">Unsaved changes</p>
        ) : null}
        {dirty ? (
          <Button
            type="button"
            size="xs"
            onClick={() => void save(target)}
            loading={savingSection === target}
            loadingLabel="Saving…"
            disabled={savingSection !== null || uploading}
            className="h-9 px-4 text-sm font-medium"
          >
            Save changes
          </Button>
        ) : null}
      </div>
    );
  }

  function saveFocusedSection() {
    if (!formRef.current) return;
    const sectionId = document.activeElement?.closest("section")?.id;
    const target =
      sectionId === "course-details"
        ? "details"
        : sectionId === "learning-rules"
          ? "learning"
          : sectionId === "pricing"
            ? "pricing"
            : null;
    if (target && sectionChanged(settingsFromForm(formRef.current), savedValues, target)) {
      void save(target);
    }
  }

  return (
    <form
      ref={formRef}
      onInput={syncValues}
      onChange={syncValues}
      onSubmit={(event) => {
        event.preventDefault();
        saveFocusedSection();
      }}
      className={cn("space-y-7", section === null && "hidden")}
    >
      {/* Course details */}
      <section id="course-details" aria-labelledby="course-details-title" className={rowClass("details")}>
        <div className="min-w-0 space-y-1.5">
          <h2 id="course-details-title" className="text-[15px] font-semibold tracking-tight text-foreground">
            Catalog listing
          </h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            The title, summary, and cover image learners see in the catalog and course cards.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="space-y-5 p-5">
            <Field label="Course title" htmlFor="course-title">
              <Input
                id="course-title"
                name="title"
                defaultValue={course.title}
                minLength={3}
                maxLength={120}
                required
                className="h-9"
              />
            </Field>
            <Field
              label="Short description"
              htmlFor="course-description"
              hint="A quick explanation of what learners will build."
            >
              <Textarea
                id="course-description"
                name="description"
                defaultValue={course.description ?? ""}
                maxLength={2000}
                rows={4}
                placeholder="What will learners build and understand?"
              />
            </Field>
            <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <div className="space-y-4">
                <Field
                  label="Cover image"
                  htmlFor="course-cover-file"
                  hint="JPEG, PNG, WebP, GIF, or AVIF up to 8 MB."
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      id="course-cover-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={(event) => void uploadCover(event)}
                      className="sr-only"
                      disabled={uploading}
                    />
                    <label
                      htmlFor="course-cover-file"
                      className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/60 focus-within:ring-2 focus-within:ring-ring/30"
                    >
                      <TeachIcon name="upload" className="size-4" />
                      {uploading ? "Uploading…" : "Upload cover"}
                    </label>
                    {uploading ? (
                      <span role="status" className="text-xs text-muted-foreground">
                        Sending image to storage…
                      </span>
                    ) : null}
                  </div>
                </Field>
                <Field label="Or image URL" htmlFor="course-cover-url">
                  <Input
                    id="course-cover-url"
                    name="coverUrl"
                    type="text"
                    inputMode="url"
                    value={coverUrl}
                    onChange={(event) => {
                      setCoverUrl(event.target.value);
                      setSavedSection(null);
                    }}
                    maxLength={2048}
                    placeholder="https://example.com/cover.jpg"
                    className="h-9"
                  />
                </Field>
              </div>
              <div className="min-w-0">
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">Preview</p>
                <div className="overflow-hidden rounded-lg border border-border bg-muted/30">
                  {coverPreviewUrl ? (
                    <Image
                      unoptimized
                      width={1600}
                      height={900}
                      src={coverPreviewUrl}
                      alt={`Cover for ${course.title}`}
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-video items-center justify-center text-muted-foreground/70">
                      <TeachIcon name="image" className="size-6" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          {footer("details")}
        </div>
      </section>

      {/* Learner experience */}
      <section id="learning-rules" aria-labelledby="learning-rules-title" className={rowClass("learning")}>
        <div className="min-w-0 space-y-1.5">
          <h2 id="learning-rules-title" className="text-[15px] font-semibold tracking-tight text-foreground">
            Progression & catalog metadata
          </h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Set expectations, catalog discovery tags, and how learners unlock chapters and modules.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="space-y-5 p-5">
            <Field
              label="Project goal"
              htmlFor="course-goal"
              hint="One clear outcome learners can work toward."
            >
              <Input
                id="course-goal"
                name="projectGoal"
                defaultValue={course.projectGoal ?? ""}
                maxLength={1000}
                placeholder="Ship a real multi-vendor marketplace"
                className="h-9"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Difficulty" htmlFor="course-difficulty">
                <select
                  id="course-difficulty"
                  name="difficulty"
                  defaultValue={course.difficulty ?? ""}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="">Not set</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Hard">Hard</option>
                </select>
              </Field>
              <Field label="Estimated hours" htmlFor="course-hours">
                <Input
                  id="course-hours"
                  name="estimatedHours"
                  type="number"
                  min={1}
                  max={1000}
                  defaultValue={course.estimatedHours ?? ""}
                  placeholder="12"
                  className="h-9"
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Catalog category" htmlFor="course-category">
                <select
                  id="course-category"
                  name="category"
                  defaultValue={course.category}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  {COURSE_CATEGORY_INFO.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Subcategory" htmlFor="course-subcategory">
                <Input
                  id="course-subcategory"
                  name="subcategory"
                  defaultValue={course.subcategory ?? ""}
                  maxLength={80}
                  placeholder="Full Stack, AWS, or AI"
                  className="h-9"
                />
              </Field>
            </div>
            <Field
              label="Search tags"
              htmlFor="course-tags"
              hint="Comma-separated topics learners can search and filter by."
            >
              <Input
                id="course-tags"
                name="tags"
                defaultValue={course.tags.join(", ")}
                maxLength={400}
                placeholder="React, TypeScript, APIs"
                className="h-9"
              />
            </Field>
            {course.hasVariants ? (
              <Field
                label="Course variant"
                htmlFor="course-variant-assignment"
                hint="New learners get a balanced variant and cannot change it. Existing learners keep their progress."
              >
                <select
                  id="course-variant-assignment"
                  name="variantAssignment"
                  defaultValue={course.variantAssignment}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="SELF_SELECT">Learners choose their variant</option>
                  <option value="RANDOM">Assign a balanced variant</option>
                </select>
              </Field>
            ) : null}
          </div>

          <div className="divide-y divide-border border-t border-border">
            <label className="flex cursor-pointer items-start gap-3 px-5 py-4 transition-colors hover:bg-muted/25">
              <input
                type="checkbox"
                name="sequential"
                defaultChecked={course.sequential}
                className="mt-1 size-4 accent-primary"
              />
              <span>
                <span className="block text-sm font-medium text-foreground">
                  Require chapters in order
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                  Learners finish the previous chapter before opening the next one.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 px-5 py-4 transition-colors hover:bg-muted/25">
              <input
                type="checkbox"
                name="lockScopeModule"
                defaultChecked={course.lockScope === "MODULE"}
                className="mt-1 size-4 accent-primary"
              />
              <span>
                <span className="block text-sm font-medium text-foreground">
                  Each module stands alone
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                  Chapters stay in order inside a module, while every module can be started in any
                  order.
                </span>
              </span>
            </label>
            {course.aiGrading ? (
              <input
                type="hidden"
                name="autoGradeOpenQuestions"
                value={course.autoGradeOpenQuestions ? "on" : ""}
              />
            ) : (
              <label className="flex cursor-pointer items-start gap-3 px-5 py-4 transition-colors hover:bg-muted/25">
                <input
                  type="checkbox"
                  name="autoGradeOpenQuestions"
                  defaultChecked={course.autoGradeOpenQuestions}
                  className="mt-1 size-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">
                    Auto-grade text open questions with AI
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                    Short answers are graded instantly with the learner&apos;s OpenRouter key. URL
                    and project submissions still go to mentors.
                  </span>
                </span>
              </label>
            )}
          </div>
          {footer("learning")}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="pricing-title" className={rowClass("pricing")}>
        <div className="min-w-0 space-y-1.5">
          <h2 id="pricing-title" className="text-[15px] font-semibold tracking-tight text-foreground">
            Enrollment & price
          </h2>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Choose whether learners enroll for free or pay a one-time course fee.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="divide-y divide-border">
            <fieldset>
              <legend className="sr-only">Enrollment type</legend>
              <div className="divide-y divide-border">
                {(
                  [
                    { value: "FREE", label: "Free", description: "Learners enroll without paying." },
                    { value: "PAID", label: "Paid", description: "Set a price for this course." },
                  ] as const
                ).map((option) => (
                  <label
                    key={option.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 px-5 py-4 transition-colors",
                      pricingType === option.value ? "bg-primary/[0.04]" : "hover:bg-muted/25"
                    )}
                  >
                    <input
                      type="radio"
                      name="pricingType"
                      value={option.value}
                      checked={pricingType === option.value}
                      onChange={() => setPricingType(option.value)}
                      className="mt-1 size-4 accent-primary"
                    />
                    <span>
                      <span className="block text-sm font-medium text-foreground">{option.label}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field
                label="Price"
                htmlFor="course-price"
                hint={pricingType === "FREE" ? "Select Paid above to set a price." : "Amount learners pay."}
              >
                <Input
                  id="course-price"
                  name="priceDollars"
                  type="number"
                  min={0.01}
                  step={0.01}
                  defaultValue={
                    course.pricingType === "PAID" && course.priceCents > 0
                      ? (course.priceCents / 100).toFixed(2)
                      : ""
                  }
                  disabled={pricingType === "FREE"}
                  required={pricingType === "PAID"}
                  placeholder="49.00"
                  className="h-9"
                />
              </Field>
              <Field label="Currency" htmlFor="course-currency">
                <Input
                  id="course-currency"
                  name="currency"
                  defaultValue={course.currency}
                  minLength={3}
                  maxLength={3}
                  required
                  placeholder="USD"
                  className="h-9"
                />
              </Field>
              {pricingType === "PAID" ? (
                <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">
                  Payment collection depends on the course checkout configuration.
                </p>
              ) : null}
            </div>
          </div>
          {footer("pricing")}
        </div>
      </section>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[13px] font-medium text-foreground">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** What AI grading applies to this course today, in clean two-column editorial layout. */
export function CourseAiGradingSummary({ course }: { course: CourseSettingsView }) {
  if (!course.aiGrading) return null;
  const items = [
    {
      label: "First-pass review",
      value: course.aiGrading.effective.reviewDraft ? "On" : "Off",
      active: course.aiGrading.effective.reviewDraft,
      own: course.aiGrading.own.reviewDraft !== null,
    },
    {
      label: "Instant grading",
      value: course.aiGrading.effective.instantGrading ? "On" : "Off",
      active: course.aiGrading.effective.instantGrading,
      own: course.aiGrading.own.instantGrading !== null,
    },
    {
      label: "Grading model",
      value: aiGradingModelLabel(course.aiGrading.effective.model),
      active: false,
      own: course.aiGrading.own.model !== null,
    },
  ];

  return (
    <section
      id="ai-grading"
      aria-labelledby="ai-grading-heading"
      className="scroll-mt-24 grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8"
    >
      <div className="min-w-0 space-y-1.5">
        <h2 id="ai-grading-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
          AI grading
        </h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Workspace defaults applied to open-ended questions and first-pass review drafts in this
          course.
        </p>
        <Link
          href="/ai-grading"
          className="inline-flex items-center gap-1 pt-1 text-[13px] font-medium text-primary hover:underline"
        >
          <span>Change workspace defaults</span>
          <TeachIcon name="arrowRight" className="size-3.5" />
        </Link>
      </div>

      <dl className="grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {items.map((item) => (
          <div key={item.label} className="px-4 py-4">
            <dt className="text-xs font-medium text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <span>{item.value}</span>
              {item.active ? <span className="size-1.5 rounded-full bg-ok" aria-hidden /> : null}
            </dd>
            <dd
              className={cn(
                "mt-0.5 text-xs",
                item.own ? "font-medium text-primary" : "text-muted-foreground"
              )}
            >
              {item.own ? "Custom for this course" : "Uses workspace default"}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
