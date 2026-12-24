/**
 * Shown while a layout finds out who the visitor is. It is blank on purpose: public pages, the
 * learner workspace and the admin pages have different shapes, and guessing one makes the page jump.
 * Each area has its own loading screen inside its layout.
 */
export default function Loading() {
  return (
    <div role="status" className="min-h-dvh">
      <span className="sr-only">Loading</span>
    </div>
  );
}
