export default async (req: Request): Promise<Response> => {
  try {
    const url = new URL(req.url);
    const endpoint = url.searchParams.get("endpoint");

    if (!endpoint || !endpoint.startsWith("/")) {
      return new Response(
        JSON.stringify({ error: "Missing or invalid 'endpoint' query parameter" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const apiKey = process.env.COINGECKO_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "COINGECKO_API_KEY is not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const targetUrl = new URL(`https://pro-api.coingecko.com/api/v3${endpoint}`);
    url.searchParams.forEach((value, key) => {
      if (key !== "endpoint") {
        targetUrl.searchParams.set(key, value);
      }
    });

    const upstreamRes = await fetch(targetUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "x-cg-pro-api-key": apiKey,
      },
    });

    const bodyText = await upstreamRes.text();
    return new Response(bodyText, {
      status: upstreamRes.status,
      headers: {
        "Content-Type": upstreamRes.headers.get("content-type") ?? "application/json",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown proxy error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
