import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "No access to this course" };

export default function NoCourseAccessPage() {
  return (
    <section className="mx-auto my-12 max-w-xl rounded-xl border bg-card p-6 text-card-foreground">
      <h1 className="text-lg font-semibold">You don&apos;t have access to this course</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your account does not teach it. Ask the course owner to add you as an instructor.
      </p>
      <Link href="/courses" className={cn(buttonVariants(), "mt-4")}>
        Back to my courses
      </Link>
    </section>
  );
}
