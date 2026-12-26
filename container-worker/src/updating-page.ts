// What a visitor sees while the one container is being replaced or woken up. Before this page, a
// browser waited 30 seconds and then showed an error (about five minutes on 24 December 2026).

/** A visit to a page, and not a file, a form or data that the app's own code asks for. */
export function isPageVisit(request: Request): boolean {
  return request.method === "GET" && !request.headers.has("rsc") && (request.headers.get("accept") ?? "").includes("text/html");
}

/** What @cloudflare/containers answers when no container is ready. An error of the app itself has another text. */
const NOT_READY = /^(There is no Container instance|Failed to start container|Container suddenly disconnected|Error proxying request to container)/;

export async function isNotReady(response: Response): Promise<boolean> {
  if (response.status !== 503 && response.status !== 500) return false;
  if (response.status === 503) return true;
  return NOT_READY.test(await response.clone().text());
}

/** Asks for the page until it comes, for at most `limit` milliseconds. Then it answers with the updating page. */
export async function pageOrUpdating(ask: () => Promise<Response>, limit = 20_000, pause = 1_500): Promise<Response> {
  const late = Symbol("late");
  const end = Date.now() + limit;
  const until = <T>(work: Promise<T>) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clock = new Promise<typeof late>((resolve) => {
      timer = setTimeout(() => resolve(late), Math.max(0, end - Date.now()));
    });
    return Promise.race([work, clock]).finally(() => clearTimeout(timer));
  };
  while (Date.now() < end) {
    // A container that dies in the middle of a request throws, which means the same as not ready.
    const answer = await until(ask().catch(() => null));
    if (answer === late) break;
    if (answer && !(await isNotReady(answer))) return answer;
    await until(new Promise((resolve) => setTimeout(resolve, pause)));
  }
  return new Response(UPDATING, {
    status: 503,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "10" },
  });
}

const UPDATING = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="8">
<meta name="robots" content="noindex">
<title>Edorax is updating</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 17px/1.6 system-ui, sans-serif; background: Canvas; color: CanvasText; }
  main { max-width: 26rem; padding: 2rem 1.25rem; text-align: center; }
  h1 { font-size: 1.6rem; line-height: 1.25; margin: 0 0 .75rem; }
  p { margin: 0 0 .75rem; }
</style>
</head>
<body>
<main>
<img src="/logo.svg" alt="Edorax" width="140" height="40">
<h1>We are updating Edorax</h1>
<p>This takes a few minutes at most. Your saved progress is safe.</p>
<p>This page opens by itself when we are back.</p>
</main>
</body>
</html>
`;
