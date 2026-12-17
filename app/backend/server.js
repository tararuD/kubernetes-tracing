const express = require("express");
const { Pool } = require("pg");

// The connection settings come from PGHOST, PGUSER, PGPASSWORD and PGDATABASE
const db = new Pool();
const app = express();
app.use(express.json());

// Send database errors to Express
const route = (action) => (req, res, next) => action(req, res).catch(next);

app.get("/health", route(async (req, res) => {
  await db.query("SELECT 1");
  res.json({ ok: true });
}));

app.get("/api/notes", route(async (req, res) => {
  const { rows } = await db.query("SELECT id, text FROM notes ORDER BY id DESC LIMIT 20");
  res.json(rows);
}));

app.post("/api/notes", route(async (req, res) => {
  const text = String(req.body.text || "").trim();
  if (!text) return res.status(400).json({ error: "text is required" });
  const { rows } = await db.query("INSERT INTO notes (text) VALUES ($1) RETURNING id, text", [text]);
  res.status(201).json(rows[0]);
}));

async function start() {
  await db.query("CREATE TABLE IF NOT EXISTS notes (id SERIAL PRIMARY KEY, text TEXT NOT NULL)");
  app.listen(4000, () => console.log("Backend ready on port 4000"));
}

// Kubernetes restarts the pod if the database is not ready yet
start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
