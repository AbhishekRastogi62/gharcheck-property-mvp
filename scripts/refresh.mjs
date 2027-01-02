import { collect } from "./lists.mjs";
process.argv.push("--refresh");
await collect();
