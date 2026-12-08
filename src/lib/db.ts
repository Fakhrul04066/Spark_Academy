import type { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

type DatabaseRequest = {
  url?: string;
  Client: typeof PrismaClient;
  client?: PrismaClient;
  dispose?: () => Promise<void>;
};
const contextKey = Symbol.for("spark-academy.database-request");
const globalDb = globalThis as typeof globalThis & {
  db?: PrismaClient;
  [contextKey]?: AsyncLocalStorage<DatabaseRequest>;
};

export function createDatabaseClient(url = process.env.DATABASE_URL, max = 5, Client = PrismaClient) {
  if (!url) throw new Error("Database connection is not configured");
  const connection = new URL(url);
  const schema = connection.searchParams.get("schema") ?? undefined;
  if (schema) {
    // Keep raw SQL and Prisma queries in the same schema as migrations.
    const identifier = '"' + schema.replaceAll('"', '""') + '"';
    const searchPath = identifier.replace(/[\s\\]/g, "\\$&");
    const options = connection.searchParams.get("options");
    connection.searchParams.set("options", [options, "-c search_path=" + searchPath].filter(Boolean).join(" "));
    connection.searchParams.delete("schema");
  }
  return new Client({
    adapter: new PrismaPg({ connectionString: connection.toString(), max, connectionTimeoutMillis: 5000 }, { schema }),
  });
}

function client() {
  const request = globalDb[contextKey]?.getStore();
  if (request) {
    if (!request.url) throw new Error("Worker database connection is not configured");
    if (!request.client) {
      request.client = createDatabaseClient(request.url, 2, request.Client);
      request.dispose = () => request.client!.$disconnect();
    }
    return request.client;
  }
  if (globalDb[contextKey]) throw new Error("Worker database access requires a request");
  return globalDb.db ??= createDatabaseClient();
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const current = client();
    const value = Reflect.get(current, property);
    return typeof value === "function" ? value.bind(current) : value;
  },
});
