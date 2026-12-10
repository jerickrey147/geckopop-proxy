import type { Config, Context } from "@netlify/functions";

const clean = (v: string | undefined) =>
  (v ?? "").trim().replace(/^["']|["']$/g, "").trim();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

export default async (req: Request, _ctx: Context) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: { prompt?: string; vibe?: string } = {};
  try { body = await req.json(); } catch { /* handled below */ }
  const prompt = (body.prompt ?? "").trim();
  const vibe = (body.vibe ?? "Friendly Gecko").trim();
  if (!prompt) return json({ error: "prompt is required" }, 400);

  const own = clean(Netlify.env.get("GECKOPOP_GEMINI_KEY"));
  const shared = clean(Netlify.env.get("GEMINI_API_KEY"));
  const apiKey = own || shared;
  if (!apiKey) return json({ error: "Server missing Gemini key" }, 500);

  const model = clean(Netlify.env.get("GEMINI_MODEL")) || "gemini-3.5-flash-lite";

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: `You are GeckoPop, a crypto companion gecko. Vibe: ${vibe}. Keep replies short.` }],
        },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(25_000),
    },
  );

  const data: any = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Visible in Netlify function logs. Never logs the full key.
    console.error("Gemini failed", JSON.stringify({
      status: res.status,
      model,
      keySource: own ? "GECKOPOP_GEMINI_KEY" : "GEMINI_API_KEY",
      keyLen: apiKey.length,
      keyPrefix: apiKey.slice(0, 3),
      keySuffix: apiKey.slice(-2),
      gatewayBaseUrlSet: !!Netlify.env.get("GOOGLE_GEMINI_BASE_URL"),
      gatewayKeyPresent: !!Netlify.env.get("NETLIFY_AI_GATEWAY_KEY"),
      body: data,
    }));
    return json({ error: "Gemini request failed", details: data }, res.status);
  }

  const text: string =
    data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
  return json({ text: text.trim() });
};

export const config: Config = { path: undefined };
