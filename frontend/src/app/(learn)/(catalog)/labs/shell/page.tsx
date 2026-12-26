import type { Metadata } from "next";
import Link from "next/link";
import { Container, FolderOpen, LogIn, MonitorDown, Terminal } from "lucide-react";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import { shellCollections } from "@/lib/lab-collections";
import { labTopicStyle } from "@/lib/lab-topics";
import { shellLevelLabel } from "@/lib/shell-labs";
import { DesktopDownloadButtons, DesktopRequirements } from "@/components/areas/desktop-download";
import { loadDesktopDownloads, loadShellLabs } from "@/lib/shell-labs-server";
import { getSessionUser } from "@/server/auth/guards";
import { AreaHero, AreaPage, AreaSection, CardGrid, InfoCard } from "@/components/areas/area-page";
import { CollectionTile, LabCard, LabGrid } from "@/components/areas/lab-card";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Shell labs",
  description: "Hands-on shell labs on real Linux machines, containers and networks. Start in your browser, or use the free Edorax desktop app.",
  alternates: { canonical: "/labs/shell" },
  openGraph: { title: "Shell labs on Edorax", url: "/labs/shell", images: [SITE_SHARE_IMAGE] },
};

export default async function ShellLabsPage() {
  const [downloads, labs, user] = await Promise.all([loadDesktopDownloads(), loadShellLabs(), getSessionUser()]);
  const inTab = labs.filter((lab) => lab.browser);
  const hosted = labs.filter((lab) => !lab.browser && lab.hosted);
  const collections = shellCollections(labs);
  const version = downloads.find((item) => item.version)?.version;
  return (
    <AreaPage>
      <AreaHero
        eyebrow="Labs"
        title="Shell labs"
        status="live"
        mood="determined"
        intro={`Real shell work: Linux machines, containers and small networks you can break and fix from a terminal.${labs.length > 0 ? ` There are ${labs.length} labs, from your first Linux commands to Kubernetes.` : ""} Start one in your browser. The desktop app is there if you prefer your own computer.`}
      >
        <Link href="#browser" className={buttonVariants({ size: "lg" })}>
          Start in your browser
        </Link>
        <Link href="#desktop" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
          About the desktop app
        </Link>
      </AreaHero>

      <AreaSection
        id="browser"
        title="Start in your browser"
        intro={
          <>
            {inTab.length > 0 ? `${inTab.length} labs run a Linux machine inside your browser tab. ` : ""}
            {hosted.length > 0 ? `The other ${hosted.length} run on Edorax's own lab machines, also from this website. ` : ""}
            Nothing to install.{user ? "" : " You need a free account."}
          </>
        }
      >
        {collections.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {collections.map((item) => (
              <CollectionTile key={item.id} topic={labTopicStyle(item.id)} name={item.name} intro={item.intro} count={item.count} href={item.href} />
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-card p-5 text-base text-muted-foreground">The shell labs could not be loaded right now. Try again in a minute.</p>
        )}
        {inTab.length > 0 ? (
          <div className="mt-8">
            <h3 className="mb-4 text-xl tracking-[-0.02em]">Good first labs</h3>
            <LabGrid>
              {inTab.slice(0, 6).map((lab) => (
                <LabCard key={lab.slug} title={lab.title} body={lab.summary} href={`/labs/shell/${lab.slug}`} topic={labTopicStyle(lab.topic)} facts={[shellLevelLabel(lab.level), ...(lab.minutes > 0 ? [`${lab.minutes} min`] : [])]} />
              ))}
            </LabGrid>
          </div>
        ) : null}
      </AreaSection>

      <AreaSection id="what" title="What you will do">
        <CardGrid>
          <InfoCard icon={<Terminal className="size-6" />} title="A real terminal" body="Type real commands on a real machine. Nothing is simulated, so what you learn works at work." />
          <InfoCard icon={<Container className="size-6" />} title="Machines that reset" body="Each lab starts from a clean machine or container. Break it as much as you like, then reset." />
          <InfoCard icon={<FolderOpen className="size-6" />} title="Checked by tests" body="Tests look at the machine to see whether the task is done, and explain what is still missing." />
        </CardGrid>
      </AreaSection>

      <AreaSection id="desktop" title="The desktop app" intro="The same labs in Docker on your own computer, with your courses beside them. Your lab progress is saved on your account.">
        <div className="grid gap-5 lg:grid-cols-2">
          <DocBlock icon={<MonitorDown className="size-5" />} title="What it does today">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Run the shell labs: each gives you a task, hints and a Check button that looks at the machine.</li>
              <li>Browse the courses, and read lessons in a native reader, with the same diagrams, labs and quizzes as the web.</li>
              <li>Open a course IDE beside a lesson: edit files, run a terminal, and check exercises.</li>
              <li>Run the terminal on your own machine, or in an isolated Docker Linux workspace.</li>
            </ul>
          </DocBlock>
          <DocBlock icon={<LogIn className="size-5" />} title="Signing in">
            <p>
              Sign in opens your normal browser. You approve the desktop app on the web, and it receives a short-lived, single-use code. Your
              password never goes into the desktop app, and closing the app signs you out.
            </p>
          </DocBlock>
          <DocBlock icon={<Container className="size-5" />} title="Docker workspaces">
            <p>
              A Docker workspace has no network, a read-only base and limits on CPU, memory and processes. Stop keeps your files; Reset asks
              before it removes them.
            </p>
          </DocBlock>
          <DocBlock icon={<Terminal className="size-5" />} title="Still to come">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Labs that need their own kernel, such as systemd and disk storage.</li>
              <li>Installers that are signed, so Windows and macOS stop showing a warning.</li>
              <li>An app that updates itself. For now you download a new version.</li>
            </ul>
          </DocBlock>
        </div>
      </AreaSection>

      <AreaSection id="download" title="Download the desktop app">
        <div className="border border-border bg-card p-6">
          <h3 className="text-lg tracking-[-0.01em]">Check this first</h3>
          <DesktopRequirements className="mt-2" />
          <DesktopDownloadButtons className="mt-5" options={downloads} />
          {version ? <p className="mt-3 text-sm text-muted-foreground">Version {version}, early release.</p> : null}
        </div>
      </AreaSection>
    </AreaPage>
  );
}

function DocBlock({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="border border-border bg-card p-5 text-base text-muted-foreground">
      <h3 className="flex items-center gap-2 text-lg tracking-[-0.01em] text-foreground">
        <span aria-hidden className="grid size-8 place-items-center rounded-md bg-secondary text-primary">
          {icon}
        </span>
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}
