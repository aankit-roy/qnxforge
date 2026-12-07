import http from "node:http";
import { loadAgentConfig } from "./env.js";
import { handleAgentRequest } from "./routes/router.js";

const config = loadAgentConfig();

if (!config.token || config.token.length < 16) {
  console.error(
    "[qnxforge-agent] Refusing to start without a valid QNX_AGENT_TOKEN (>= 16 chars) in agent/.env."
  );
  process.exit(1);
}

const server = http.createServer((req, res) => {
  void handleAgentRequest(req, res, config).catch((err) => {
    console.error("[qnxforge-agent] Unhandled request error:", err);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
    }
    res.end(JSON.stringify({ error: "Internal local agent error." }));
  });
});

server.listen(config.port, config.host, () => {
  console.log(
    `[qnxforge-agent] Listening on http://${config.host}:${config.port} (default SDP: ${config.defaultQnxBase})`
  );
});

function shutdown(signal: string) {
  console.log(`[qnxforge-agent] Received ${signal}, shutting down...`);
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
