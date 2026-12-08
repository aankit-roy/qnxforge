import crypto from "node:crypto";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const force = process.argv.includes("--force");

const rootEnvPath = path.join(rootDir, ".env");
const agentEnvPath = path.join(rootDir, "agent", ".env");

function readTokenFromEnv(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const content = fs.readFileSync(filePath, "utf-8");
  const match = content.match(/^QNX_AGENT_TOKEN="?([^"\r\n]+)"?/m);
  return match ? match[1].trim() : null;
}

const existingToken =
  readTokenFromEnv(rootEnvPath) ?? readTokenFromEnv(agentEnvPath);
const token =
  !force && existingToken && existingToken.length >= 16
    ? existingToken
    : crypto.randomBytes(24).toString("hex");

if (force || !fs.existsSync(rootEnvPath)) {
  fs.writeFileSync(
    rootEnvPath,
    [
      'DATABASE_URL="file:./qnxforge.db"',
      'QNX_AGENT_URL="http://127.0.0.1:4780"',
      `QNX_AGENT_TOKEN="${token}"`,
      "",
    ].join("\n"),
    "utf8"
  );
  console.log("[setup] Wrote .env");
} else {
  console.log("[setup] Preserved existing .env");
}

if (force || !fs.existsSync(agentEnvPath)) {
  fs.writeFileSync(
    agentEnvPath,
    [
      "QNX_AGENT_HOST=127.0.0.1",
      "QNX_AGENT_PORT=4780",
      `QNX_AGENT_TOKEN=${token}`,
      "QNX_DEFAULT_BASE=C:\\QNX\\qnx800_2",
      "",
    ].join("\n"),
    "utf8"
  );
  console.log("[setup] Wrote agent/.env");
} else {
  console.log("[setup] Preserved existing agent/.env");
}

const prismaClientEntry = path.join(
  rootDir,
  "node_modules",
  ".prisma",
  "client",
  "index.js"
);
console.log("[setup] Generating Prisma client...");
try {
  execSync("npx prisma generate", { stdio: "inherit", cwd: rootDir });
} catch (err) {
  if (!force && fs.existsSync(prismaClientEntry)) {
    console.warn(
      "[setup] Prisma client already present (engine DLL locked by a running server); continuing."
    );
  } else {
    throw err;
  }
}

console.log("[setup] Applying SQLite migrations...");
execSync("npx prisma migrate deploy", { stdio: "inherit", cwd: rootDir });

console.log("[setup] Building local QNX agent...");
execSync("npm run agent:build", { stdio: "inherit", cwd: rootDir });

console.log(
  '\n[setup] Complete! Start Terminal 1: "npm run agent:dev" and Terminal 2: "npm run dev".'
);
