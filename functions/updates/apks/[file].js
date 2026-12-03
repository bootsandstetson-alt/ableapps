// Serve immutable, verified beta APKs from the dedicated private R2 bucket.
// Populate APK_RELEASES only with approved, signed beta releases.
export async function onRequest({ request, env, params }) {
    if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const key = params.file;
    if (typeof key !== "string" || !/^talking-alarm-build[1-9][0-9]{0,8}\.apk$/.test(key)) {
        return new Response("APK unavailable", { status: 404 });
    }
    if (!env.APK_RELEASES) {
        return new Response("Release storage unavailable", { status: 503 });
    }
    const object = request.method === "HEAD"
        ? await env.APK_RELEASES.head(key)
        : await env.APK_RELEASES.get(key);
    if (!object || object.size < 1 || object.size > 100 * 1024 * 1024) {
        return new Response("APK unavailable", { status: 404 });
    }
    const headers = {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="' + key + '"',
        "Content-Length": String(object.size),
        "Cache-Control": "public, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff"
    };
    if (object.httpEtag) headers.ETag = object.httpEtag;
    return new Response(request.method === "HEAD" ? null : object.body, { headers });
}
