"use client";

import { useState } from "react";
import { MagicLinkForm, PasswordLoginForm } from "@/components/auth/login-forms";
import { cn } from "@/lib/utils";

type Tab = "password" | "magic";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "password", label: "Password" },
  { id: "magic", label: "Magic link" },
];

/** Segmented Password / Magic link switch. Both forms keep their own server actions. */
export function LoginCardTabs({
  redirectTo,
  defaultEmail,
  switchToSignup,
}: {
  redirectTo?: string | null;
  defaultEmail?: string;
  switchToSignup: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("password");
  const [forgot, setForgot] = useState(false);

  return (
    <>
      <div role="tablist" aria-label="Sign-in method" className="mb-6 grid grid-cols-2 gap-2">
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`login-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`login-panel-${item.id}`}
              onClick={() => {
                setTab(item.id);
                setForgot(false);
              }}
              className={cn(
                "min-h-12 rounded-md border-2 px-4 text-[15px] font-bold outline-none transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card text-foreground hover:border-primary",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "password" ? (
        <div role="tabpanel" id="login-panel-password" aria-labelledby="login-tab-password">
          <PasswordLoginForm
            redirectTo={redirectTo}
            defaultEmail={defaultEmail}
            onForgot={() => {
              setTab("magic");
              setForgot(true);
            }}
          />
          <p className="mt-6 text-center text-base text-muted-foreground">{switchToSignup}</p>
        </div>
      ) : (
        <div role="tabpanel" id="login-panel-magic" aria-labelledby="login-tab-magic">
          {forgot ? (
            <p role="status" className="mb-4 border-2 border-border bg-card px-3.5 py-3 text-[15px]">
              Forgot your password? Type your email, and we send you a link that signs you in without it.
            </p>
          ) : null}
          <MagicLinkForm redirectTo={redirectTo} focusEmail={forgot} />
          <p className="mt-6 text-center text-base text-muted-foreground">
            We email you a link. No password needed.
          </p>
        </div>
      )}
    </>
  );
}
