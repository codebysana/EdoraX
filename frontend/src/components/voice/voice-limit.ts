import { ApiError } from "@/lib/api-client";

/** The server's answer once a session has used up its turns or its time. Trying again cannot help. */
export function isVoiceLimitError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "VOICE_LIMIT_REACHED";
}
