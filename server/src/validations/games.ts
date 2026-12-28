import { z } from "zod";
import { GAME_IDS } from "../shared/games/catalog.js";

export const gameParams = z.object({ gameId: z.enum(GAME_IDS) });
export const gameDayParams = gameParams.extend({ day: z.iso.date() });
/** Each game checks the shape of its own answer. */
export const gameAnswerBody = z.object({ answer: z.unknown() });
