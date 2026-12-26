import { SiteHeader } from "@/components/site/site-header";

// The header stays in place while a public page is fetched. Nothing is drawn under it, because the
// home page, a guide and the About page have different shapes and guessing one makes the page jump.
export default function Loading() {
  return (
    <div style={{ minHeight: "100dvh", background: "#F6F7FB" }}>
      <SiteHeader tone="light" account="unknown" />
      <div role="status">
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}
