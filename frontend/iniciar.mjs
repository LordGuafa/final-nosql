import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

mkdirSync("claves", { recursive: true });
for (const name of ["JWT_SECRET", "INTERNAL_SERVICE_TOKEN"]) {
  if (process.env[name]) continue;
  const file = "claves/" + name;
  try {
    writeFileSync(file, randomBytes(48).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  process.env[name] = readFileSync(file, "utf8");
}
for (const [service, port] of [
  ["USERS", 3001],
  ["CATALOG", 3002],
  ["COMMERCE", 3003],
]) {
  process.env[service + "_URL"] = "http://127.0.0.1:" + port;
}
const entries = [
  "users-service",
  "catalog-service",
  "commerce-service",
  "gateway",
].map((name) => "services/" + name + "/dist/index.js");
entries.push("frontend/server.mjs");
const children = entries.map((entry) =>
  spawn(process.execPath, [entry], { stdio: "inherit" }),
);
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill("SIGTERM");
}
for (const child of children) child.on("exit", (code) => stop(code || 1));
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));
