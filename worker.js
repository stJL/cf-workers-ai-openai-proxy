export default {
  async fetch(request, env) {
    // 1. Handle CORS preflight requests
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    // 2. Bearer Token Authentication (Reads from env.API_KEY)
    const authHeader = request.headers.get("Authorization") || "";
    const validKey = env.API_KEY ? env.API_KEY.trim() : "sk-your-secret-key";
    if (authHeader !== `Bearer ${validKey}`) {
      return jsonResponse({ error: { message: "Invalid API Key" } }, 401);
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // =================================================================
      // Endpoint A: Dynamic Model List (/v1/models)
      // =================================================================
      if (path.endsWith("/models") && request.method === "GET") {
        const onlyFreeEnv = (env.ONLY_FREE_MODELS ?? "true").toString().trim().toLowerCase();
        const onlyFree = onlyFreeEnv !== "false" && onlyFreeEnv !== "0";

        if (env.CF_ACCOUNT_ID && env.CF_API_TOKEN) {
          const cfHost = ["api", "cloudflare", "com"].join(".");
          const cfApiUrl = `https://${cfHost}/client/v4/accounts/${env.CF_ACCOUNT_ID.trim()}/ai/models/search?per_page=100`;
          
          const cfResp = await fetch(cfApiUrl, {
            headers: { Authorization: `Bearer ${env.CF_API_TOKEN.trim()}` },
          });
          const cfData = await cfResp.json();

          if (cfData.success && Array.isArray(cfData.result)) {
            let modelList = cfData.result;

            // Filter out paid models when ONLY_FREE_MODELS is enabled
            if (onlyFree) {
              modelList = modelList.filter(
                (m) => !(m.properties || []).some((p) => p.property_id === "paid" && p.value === "true")
              );
            }

            const formattedModels = modelList.map((m) => ({
              id: m.name,
              object: "model",
              created: 1733240000,
              owned_by: "cloudflare",
            }));

            return jsonResponse({ object: "list", data: formattedModels });
          }
        }

        // Fallback curated list when CF_ACCOUNT_ID / CF_API_TOKEN are not provided
        const fallbackModels = [
          "@cf/black-forest-labs/flux-1-schnell",
          "@cf/black-forest-labs/flux-2-dev",
          "@cf/black-forest-labs/flux-2-klein-9b",
          "@cf/leonardo/phoenix-1.0",
          "@cf/qwen/qwen3.8-27b",
          "@cf/google/gemma-4-26b-a4b-it",
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          "@cf/baai/bge-m3",
        ];
        return jsonResponse({
          object: "list",
          data: fallbackModels.map((id) => ({ id, object: "model", created: 1733240000, owned_by: "cloudflare" })),
        });
      }

      // =================================================================
      // Endpoint B: Image Generation (/v1/images/generations)
      // =================================================================
      if (path.endsWith("/images/generations") && request.method === "POST") {
        const body = await request.json();
        const prompt = body.prompt || "a cute cat";
        const model = body.model && body.model.startsWith("@cf/")
          ? body.model
          : "@cf/black-forest-labs/flux-1-schnell";

        const aiPayload = { prompt };
        if (body.num_steps) aiPayload.num_steps = body.num_steps;

        const aiResp = await env.AI.run(model, aiPayload);
        const base64Image = await toBase64(aiResp);

        return jsonResponse({
          created: Math.floor(Date.now() / 1000),
          data: [{ b64_json: base64Image }],
        });
      }

      // =================================================================
      // Endpoint C: Chat Completions (/v1/chat/completions)
      // =================================================================
      if (path.endsWith("/chat/completions") && request.method === "POST") {
        const body = await request.json();
        const model = body.model && body.model.startsWith("@cf/")
          ? body.model
          : "@cf/qwen/qwen3.8-27b";

        // Sanitize non-standard OpenAI fields (e.g. modalities) to prevent Cloudflare 400 errors
        const cleanPayload = {
          messages: body.messages || [],
          stream: Boolean(body.stream),
        };
        if (body.temperature !== undefined) cleanPayload.temperature = body.temperature;
        if (body.max_tokens !== undefined) cleanPayload.max_tokens = body.max_tokens;
        if (body.top_p !== undefined) cleanPayload.top_p = body.top_p;

        const aiResp = await env.AI.run(model, cleanPayload);

        if (cleanPayload.stream) {
          return new Response(aiResp, {
            headers: {
              "Content-Type": "text/event-stream",
              "Cache-Control": "no-cache",
              "Access-Control-Allow-Origin": "*",
            },
          });
        }

        const replyText = aiResp.response || (aiResp.choices && aiResp.choices[0]?.message?.content) || JSON.stringify(aiResp);
        return jsonResponse({
          id: "chatcmpl-" + crypto.randomUUID(),
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: model,
          choices: [{
            index: 0,
            message: { role: "assistant", content: replyText },
            finish_reason: "stop",
          }],
        });
      }

      // =================================================================
      // Endpoint D: Embeddings (/v1/embeddings)
      // =================================================================
      if (path.endsWith("/embeddings") && request.method === "POST") {
        const body = await request.json();
        const model = body.model && body.model.startsWith("@cf/") ? body.model : "@cf/baai/bge-m3";
        const inputs = Array.isArray(body.input) ? body.input : [body.input];

        const aiResp = await env.AI.run(model, { text: inputs });
        const vectors = aiResp.data || [];

        return jsonResponse({
          object: "list",
          data: vectors.map((embedding, index) => ({
            object: "embedding",
            index,
            embedding,
          })),
          model,
        });
      }

      return jsonResponse({ error: { message: `Unsupported endpoint: ${path}` } }, 404);
    } catch (err) {
      return jsonResponse({ error: { message: err.message || "Worker Internal Error" } }, 500);
    }
  },
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

async function toBase64(aiResponse) {
  if (aiResponse && typeof aiResponse === "object" && aiResponse.image) {
    return aiResponse.image;
  }
  const arrayBuffer = await new Response(aiResponse).arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = "";
  const chunkSize = 8192;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
