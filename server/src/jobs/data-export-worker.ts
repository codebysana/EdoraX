import { isTest } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { processNextExport, setExportQueuedListener, sweepExports } from "../services/data-center/exports.js";

// Builds data exports outside the request that asked for them, one at a time so a burst of
// requests cannot crowd out normal traffic. The queue is the DataExportRequest table, so work
// survives a restart.

const INTERVAL_MS = 15_000;

export function startDataExportWorker(): () => void {
  if (isTest) return () => undefined;
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await sweepExports();
      while (await processNextExport()) {
        // drain the queue
      }
    } catch (error) {
      logger.error({ err: error }, "[data-export] worker tick failed");
    } finally {
      running = false;
    }
  };

  setExportQueuedListener(() => void tick());
  const timer = setInterval(() => void tick(), INTERVAL_MS);
  timer.unref();
  void tick();

  return () => {
    clearInterval(timer);
    setExportQueuedListener(() => undefined);
  };
}
