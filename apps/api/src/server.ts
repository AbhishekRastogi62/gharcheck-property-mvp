import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { buildServer } from "./app.js";
import { createDatabase, initializeDatabase, seedDemoData } from "./db.js";

const port = Number(process.env.API_PORT ?? 4000);
const dataDir = resolve(process.cwd(), process.env.DATABASE_DIR ?? "../../data/property-check-db");
mkdirSync(dirname(dataDir), { recursive: true });
const db = createDatabase(dataDir);
await initializeDatabase(db);
await seedDemoData(db);

const server = buildServer(db);
await server.listen({ host: "127.0.0.1", port });
console.log(`Property Check API listening at http://127.0.0.1:${port}`);
console.log(`Local PostgreSQL-compatible data directory: ${dataDir}`);

const shutdown = async () => {
  await server.close();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
