import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

interface UnsplashResponse {
  urls: { regular: string };
  links: { download_location: string };
}

function sendJson(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(value));
}

function requestUrl(req: IncomingMessage) {
  return new URL(req.url ?? "/", "http://localhost");
}

/** Development proxy: keeps the Unsplash key on the server and tracks chosen photos. */
export function unsplashApiPlugin(accessKey: string | undefined): Plugin {
  return {
    name: "editx-unsplash-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/unsplash", async (req, res, next) => {
        if (!req.url) return next();
        if (!accessKey) {
          sendJson(res, 503, { message: "Set UNSPLASH_ACCESS_KEY to enable Unsplash search." });
          return;
        }

        const path = requestUrl(req);
        const photoRoute = /^\/photos\/([^/]+)(\/use)?$/.exec(path.pathname);
        try {
          const headers = { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" };
          if (req.method === "GET" && path.pathname === "/search") {
            const page = Math.max(1, Number(path.searchParams.get("page")) || 1);
            const query = path.searchParams.get("query")?.trim();
            const endpoint = query ? "search/photos" : "photos";
            const upstream = new URL(`https://api.unsplash.com/${endpoint}`);
            upstream.searchParams.set("page", String(page));
            upstream.searchParams.set("per_page", "24");
            if (query) upstream.searchParams.set("query", query);
            const response = await fetch(upstream, { headers, signal: AbortSignal.timeout(10_000) });
            if (!response.ok) {
              sendJson(res, response.status, { message: `Unsplash search failed (${response.status}).` });
              return;
            }
            const body = await response.json();
            const results = Array.isArray(body) ? body : body.results;
            const totalPages = Array.isArray(body)
              ? page + (response.headers.get("link")?.includes('rel="next"') ? 1 : 0)
              : body.total_pages;
            sendJson(res, 200, { results, total_pages: totalPages });
            return;
          }
          if (req.method === "GET" && photoRoute && !photoRoute[2]) {
            const response = await fetch(
              `https://api.unsplash.com/photos/${encodeURIComponent(photoRoute[1])}`,
              { headers, signal: AbortSignal.timeout(10_000) },
            );
            if (!response.ok) {
              sendJson(res, response.status, { message: `Unsplash photo lookup failed (${response.status}).` });
              return;
            }
            const photo = (await response.json()) as UnsplashResponse;
            sendJson(res, 200, { url: photo.urls.regular });
            return;
          }
          if (req.method === "POST" && photoRoute?.[2]) {
            const response = await fetch(
              `https://api.unsplash.com/photos/${encodeURIComponent(photoRoute[1])}`,
              { headers, signal: AbortSignal.timeout(10_000) },
            );
            if (!response.ok) {
              sendJson(res, response.status, { message: `Unsplash photo lookup failed (${response.status}).` });
              return;
            }
            const photo = (await response.json()) as UnsplashResponse;
            const tracked = await fetch(photo.links.download_location, {
              headers,
              signal: AbortSignal.timeout(10_000),
            });
            if (!tracked.ok) {
              sendJson(res, tracked.status, { message: `Unsplash usage tracking failed (${tracked.status}).` });
              return;
            }
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
        } catch (error) {
          sendJson(res, 502, {
            message: error instanceof Error ? error.message : "Unsplash request failed.",
          });
        }
      });
    },
  };
}
