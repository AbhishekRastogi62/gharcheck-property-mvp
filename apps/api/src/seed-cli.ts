import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createDatabase, initializeDatabase, seedDemoData } from "./db.js";

const dataDir = resolve(process.cwd(), process.env.DATABASE_DIR ?? "../../data/property-check-db");
mkdirSync(dirname(dataDir), { recursive: true });
const db = createDatabase(dataDir);
await initializeDatabase(db);
await seedDemoData(db);
console.log(`Database schema ready and demo row seeded at ${dataDir}`);
await db.close();
