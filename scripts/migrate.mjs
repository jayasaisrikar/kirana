#!/usr/bin/env node
// Runs every migrations/*.sql in order, remembering what has been applied.
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, "..", "migrations");

const url = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");

const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
const done = new Set((await client.query("select name from schema_migrations")).rows.map((r) => r.name));

for (const file of files) {
  if (done.has(file)) {
    console.log(`skip ${file}`);
    continue;
  }
  const sql = await readFile(join(dir, file), "utf8");
  console.log(`apply ${file}`);
  try {
    await client.query("begin");
    await client.query(sql);
    await client.query("insert into schema_migrations (name) values ($1)", [file]);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    console.error(`failed ${file}:`, error.message);
    process.exit(1);
  }
}
await client.end();
console.log("migrations up to date");
