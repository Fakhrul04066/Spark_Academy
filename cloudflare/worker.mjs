import { AsyncLocalStorage } from "node:async_hooks";
import prismaWorker from "../node_modules/.prisma/client/wasm.js";
import app from "../.open-next/worker.js";

const databaseContext = globalThis[Symbol.for("spark-academy.database-request")] ??= new AsyncLocalStorage();

function privateResponse(request, response) {
  const path = new URL(request.url).pathname;
  if (path === "/api/public/stats" || !/^\/(api|student|teacher|admin|guardian|auth)(\/|$)/.test(path)) return response;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function fetchWorker(request, env, ctx) {
    const resources = { url: env.HYPERDRIVE?.connectionString || env.DATABASE_URL, Client: prismaWorker.PrismaClient, dispose: undefined };
    return databaseContext.run(resources, async () => {
      try {
        const response = privateResponse(request, await app.fetch(request, env, ctx));
        if (response.body) {
          const { readable, writable } = new TransformStream();
          const piped = response.body.pipeTo(writable);
          ctx.waitUntil(piped.finally(() => resources.dispose?.()));
          return new Response(readable, { status: response.status, statusText: response.statusText, headers: response.headers });
        }
        await resources.dispose?.();
        return response;
      } catch (error) {
        await resources.dispose?.();
        throw error;
      }
    });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.pathname !== "/api/public/stats") {
      return fetchWorker(request, env, ctx);
    }
    const key = new Request(new URL(url.pathname, url.origin));
    const cached = await caches.default.match(key);
    if (cached) return cached;
    const response = await fetchWorker(request, env, ctx);
    if (response.ok && !response.headers.has("Set-Cookie")) {
      ctx.waitUntil(caches.default.put(key, response.clone()).catch(() => {}));
    }
    return response;
  },

  scheduled(_event, env, ctx) {
    if (env.SPARK_STAGING === "1" || !env.NEXTAUTH_URL || !env.CRON_SECRET) return;
    ctx.waitUntil((async () => {
      const response = await fetchWorker(new Request(new URL("/api/jobs", env.NEXTAUTH_URL), {
        headers: { Authorization: "Bearer " + env.CRON_SECRET },
      }), env, ctx);
      await response.arrayBuffer();
      if (!response.ok) throw new Error("Revision job failed with status " + response.status);
    })());
  },
};
