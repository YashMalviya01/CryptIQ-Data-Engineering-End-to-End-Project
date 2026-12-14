import { createServer } from "node:http";
import dashboardHandler from "../api/dashboard.js";

function createResponseAdapter(response) {
  const adapter = {
    status(statusCode) {
      response.statusCode = statusCode;
      return adapter;
    },
    setHeader(name, value) {
      response.setHeader(name, value);
      return adapter;
    },
    json(payload) {
      if (!response.hasHeader("Content-Type")) {
        response.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      response.end(JSON.stringify(payload));
      return adapter;
    },
    send(payload) {
      if (typeof payload === "string" || Buffer.isBuffer(payload)) {
        response.end(payload);
      } else if (payload === undefined || payload === null) {
        response.end();
      } else {
        response.end(JSON.stringify(payload));
      }
      return adapter;
    },
  };

  return adapter;
}

const server = createServer(async (request, response) => {
  const requestPath = (request.url ?? "").split("?")[0];

  if (requestPath !== "/api/dashboard") {
    response.statusCode = 404;
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify({ error: "Not found" }));
    return;
  }

  try {
    await dashboardHandler(request, createResponseAdapter(response));
  } catch {
    if (!response.headersSent) {
      response.statusCode = 500;
      response.setHeader("Content-Type", "application/json; charset=utf-8");
      response.end(
        JSON.stringify({ error: "Dashboard data temporarily unavailable" }),
      );
    } else {
      response.destroy();
    }
  }
});

server.on("error", () => {
  console.error("Could not start the local dashboard API server.");
  process.exitCode = 1;
});

server.listen(3001, "127.0.0.1", () => {
  console.log("Local dashboard API listening on http://127.0.0.1:3001");
});
