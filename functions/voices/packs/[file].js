export async function onRequest({ request, env, params }) {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const key = params.file;
    if (typeof key !== "string" || !/^[a-z0-9][a-z0-9._-]{0,95}\.zip$/.test(key)) {
        return new Response("Voice pack unavailable", { status: 404 });
    }
    if (!env.VOICE_PACKS) return new Response("Voice storage unavailable", { status: 503 });
    const object = request.method === "HEAD"
        ? await env.VOICE_PACKS.head(key)
        : await env.VOICE_PACKS.get(key);
    if (!object) return new Response("Voice pack unavailable", { status: 404 });

    return new Response(request.method === "HEAD" ? null : object.body, {
        headers: {
            "Content-Type": "application/zip",
            "Content-Length": String(object.size),
            "Cache-Control": "public, max-age=86400",
            "ETag": object.httpEtag
        }
    });
}
