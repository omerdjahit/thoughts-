import { GeminiError, judgeAvailable, sparTurn, validPartial } from "@/lib/judge";
import { sideToMove } from "@/lib/debate";
import { motionFor } from "@/lib/motions";

/**
 * POST /api/spar — the AI practice opponent's next turn: { statement, turns }.
 * Practice games are kept on the device and never change anyone's rating.
 */
const recent = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > 40;
}

// Room for a retry and the fallback model when Gemini is busy.
export const maxDuration = 60;

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!judgeAvailable()) return fail(503, "The AI opponent isn't switched on yet. Add a free Gemini key as GEMINI_API_KEY in Vercel.");
  let body: { statement?: unknown; turns?: unknown; thoughtId?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Bad request");
  }
  if (!validPartial(body.statement, body.turns)) return fail(400, "That isn't a debate in progress");
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) return fail(429, "The AI opponent needs a rest. Try again later.");
  try {
    const side = sideToMove(body.turns.length);
    const motion = typeof body.thoughtId === "string" ? motionFor(body.thoughtId) : undefined;
    const body2 = await sparTurn(motion?.motion ?? (body.statement as string), side, body.turns, motion?.[side]);
    return Response.json({ body: body2 });
  } catch (e) {
    console.error("spar", e);
    return fail(502, e instanceof GeminiError ? e.reason : "The AI opponent couldn't answer just now. Try again.");
  }
}
