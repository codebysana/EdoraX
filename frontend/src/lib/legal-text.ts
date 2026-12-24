import type { LegalSlug } from "@/lib/legal";

// The approved words of each legal page. The owner approved them on 24 December 2026.
// Change them only with the owner's approval, and change `updated` with them.

export type LegalSection = { title: string; paragraphs?: string[]; table?: { head: [string, string]; rows: [string, string][] }; after?: string[] };
export type LegalText = { updated: string; sections: LegalSection[] };

const UPDATED = "24 December 2026";

export const LEGAL_TEXT: Partial<Record<LegalSlug, LegalText>> = {
  privacy: {
    updated: UPDATED,
    sections: [
      {
        title: "What we store",
        table: {
          head: ["What", "Why"],
          rows: [
            ["Name, email, encrypted password, and your picture if you add one or use Google", "To run your account"],
            ["Answers, progress, notes, study time and certificates", "To save your place and give feedback"],
            ["Questions to mentors and files you attach", "To help you"],
            ["Text of voice tutor calls", "To show you the call and its summary"],
            ["Payment amount, date and status", "To give you access and refunds. We never see your card number"],
            ["Camera pictures, only in a secure exam and after you agree", "So a person can review the exam"],
          ],
        },
      },
      {
        title: "Who receives data, and only for its job",
        table: {
          head: ["Company", "Job"],
          rows: [
            ["Heroku and Cloudflare", "Run the site and store files"],
            ["Polar", "Payments"],
            ["Resend", "Emails"],
            ["Google", "Sign-in, if you choose it, and AI features"],
            ["Anthropic, OpenRouter, OpenAI and ElevenLabs", "AI answers, feedback and speech, when you use those features"],
            ["GitHub", "Project checks and Codespaces, if you use them"],
          ],
        },
        after: ["We do not sell your data and we do not show ads. Some of these companies work outside your country."],
      },
      {
        title: "Who else sees your work",
        paragraphs: ["Your mentors and our admins. If an organization enrolled you, it sees your progress. A certificate has a public page with your name. Your profile is public only if you choose that."],
      },
      {
        title: "Cookies",
        paragraphs: ["One cookie keeps you signed in for up to 30 days. Your browser also remembers settings, such as the theme. We do not use advertising cookies."],
      },
      {
        title: "How long we keep it",
        paragraphs: [
          "Exam pictures: 30 days. Daily app activity: 35 days. Notifications: up to 180 days. The rest stays while you have an account. After you ask us to delete it, we do so within 30 days, except payment records the law makes us keep.",
        ],
      },
      {
        title: "Your rights",
        paragraphs: ["Ask for a copy, a correction or deletion at support@edorax.com. We answer within 30 days."],
      },
    ],
  },
  refunds: {
    updated: UPDATED,
    sections: [
      {
        title: "Within 14 days",
        paragraphs: [
          "You can ask for a refund within 14 days of paying, for any reason. Write to support@edorax.com from your account's email and name the course.",
          "We refund the full price to the way you paid. Your bank may need some days to show it. Your access to the course ends when we refund it.",
        ],
      },
      {
        title: "After 14 days",
        paragraphs: ["After 14 days, we still refund you if a course does not work and we cannot fix it, or if you were charged by mistake."],
      },
    ],
  },
};
