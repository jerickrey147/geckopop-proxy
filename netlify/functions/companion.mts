interface CompanionBody {
  prompt?: string;
  vibe?: string;
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Use POST for /companion" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const rawKey = process.env.GEMINI_API_KEY;
    const apiKey = rawKey?.trim().replace(/^["']|["']$/g, "");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "GEMINI_API_KEY is not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const body = (await req.json()) as CompanionBody;
    const prompt = (body.prompt ?? "").trim();
    const vibe = (body.vibe ?? "Friendly Gecko").trim();

    if (!prompt) {
      return new Response(JSON.stringify({ error: "Prompt is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const geminiUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

    const geminiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `You are GeckoPop, a helpful Solana mobile companion app mascot. Keep replies concise and match the "${vibe}" vibe. Do not execute trades or give financial guarantees.`,
            },
          ],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
      }),
    });

    const data = await geminiRes.json();
    if (!geminiRes.ok) {
      return new Response(
        JSON.stringify({ error: "Gemini request failed", details: data }),
        { status: geminiRes.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ??
      "GeckoPop is listening!";

    return new Response(JSON.stringify({ reply: replyText }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown companion error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
