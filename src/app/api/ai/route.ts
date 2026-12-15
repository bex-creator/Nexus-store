import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Used only when GROQ_API_KEY is not configured on this server.
const FALLBACK_UPSTREAM = process.env.NEXUS_AI_UPSTREAM || "https://sparkling-forest-b544.fdfdfdsd0.workers.dev/";

type ChatMessage = { role: string; content: unknown };

/** GET /api/ai – tells the client which upstream is in use (never exposes keys). */
export async function GET() {
  return Response.json({ ok: true, provider: process.env.GROQ_API_KEY ? "groq-server-key" : "shared-worker" });
}

/** POST /api/ai – server-side proxy for Nexus AI chat completions. */
export async function POST(req: Request) {
  const limit = rateLimit(`ai:${clientIp(req)}`, 40, 60_000);
  if (!limit.ok) {
    return Response.json({ error: { message: "You're sending AI requests too quickly. Wait a moment." } }, { status: 429, headers: { "retry-after": String(limit.retryAfter) } });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: { message: "Invalid JSON body." } }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? (body.messages as ChatMessage[]) : [];
  const size = JSON.stringify(messages).length;
  if (!messages.length || messages.length > 60 || size > 200_000) {
    return Response.json({ error: { message: "Message payload is empty or too large." } }, { status: 400 });
  }

  const payload = {
    model: typeof body.model === "string" ? body.model : "openai/gpt-oss-120b",
    messages,
    temperature: typeof body.temperature === "number" ? Math.min(2, Math.max(0, body.temperature)) : 0.45,
    max_tokens: Math.min(16_000, Math.max(64, Number(body.max_tokens) || 2048)),
    ...(body.response_format ? { response_format: body.response_format } : {}),
    stream: false,
  };

  const key = process.env.GROQ_API_KEY;
  try {
    const upstream = await fetch(key ? GROQ_URL : FALLBACK_UPSTREAM, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(85_000),
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") || "application/json", "cache-control": "no-store" },
    });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return Response.json(
      { error: { message: timeout ? "The AI service timed out." : "The AI service could not be reached." } },
      { status: 502 },
    );
  }
}
