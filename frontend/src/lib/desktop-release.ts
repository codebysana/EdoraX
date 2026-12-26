import type { DesktopPlatform } from "@/shared/api/desktop-updates";

// Which file of a GitHub release a download button opens. Pure, so it is unit tested.

export type ReleaseAsset = { name: string; browser_download_url: string };
export type DesktopRelease = { tag_name: string; draft?: boolean; assets: ReleaseAsset[] };

export interface DesktopDownload {
  id: string;
  platform: DesktopPlatform;
  label: string;
  url: string;
  version: string | null;
}

const FILES: ReadonlyArray<{ id: string; platform: DesktopPlatform; label: string; file: RegExp }> = [
  { id: "windows", platform: "win32", label: "Windows", file: /\.exe$/i },
  { id: "mac", platform: "darwin", label: "macOS (Apple silicon)", file: /darwin-arm64.*\.zip$/i },
  { id: "linux-deb", platform: "linux", label: "Linux (.deb)", file: /amd64\.deb$/i },
  { id: "linux-rpm", platform: "linux", label: "Linux (.rpm)", file: /x86_64\.rpm$/i },
];

const DOWNLOAD = "https://github.com/devweekends/Edorax/releases/download/desktop-v0.1.3";

/** Used when GitHub does not answer. An older installer still works; a list of files does not help a learner. */
export const KNOWN_RELEASE: DesktopRelease = {
  tag_name: "desktop-v0.1.3",
  assets: ["Edorax.Setup.0.1.3.exe", "Edorax-darwin-arm64-0.1.3.zip", "edorax_0.1.3_amd64.deb", "edorax-0.1.3-1.x86_64.rpm"].map((name) => ({ name, browser_download_url: `${DOWNLOAD}/${name}` })),
};

/** For every system, the file in the newest release that has one. GitHub lists the newest first. */
export function downloadsFromReleases(releases: readonly DesktopRelease[]): DesktopDownload[] {
  const usable = [...releases.filter((release) => !release.draft && release.tag_name.startsWith("desktop-v")), KNOWN_RELEASE];
  return FILES.map(({ id, platform, label, file }) => {
    const release = usable.find((item) => item.assets.some((asset) => file.test(asset.name)))!;
    return { id, platform, label, url: release.assets.find((asset) => file.test(asset.name))!.browser_download_url, version: release.tag_name.replace("desktop-v", "") };
  });
}
