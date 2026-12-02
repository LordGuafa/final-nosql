import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./public/", import.meta.url));
const gateway = new URL(process.env.GATEWAY_URL || "http://127.0.0.1:3000");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};
const port = Number(process.env.PORT || 8080);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const route = decodeURIComponent(url.pathname);
    if (route.startsWith("/api/")) {
      if (route.split("/").includes("internal"))
        return res.writeHead(404).end();
      const headers = {};
      for (const key of ["authorization", "content-type", "idempotency-key"]) {
        if (req.headers[key]) headers[key] = req.headers[key];
      }
      const upstream = http.request(
        gateway,
        {
          method: req.method,
          path: url.pathname + url.search,
          headers,
          timeout: 12000,
        },
        (reply) => {
          res.writeHead(reply.statusCode, {
            "Content-Type": reply.headers["content-type"] || "application/json",
            "Cache-Control": "no-store",
          });
          reply.pipe(res);
        },
      );
      upstream.on("timeout", () => upstream.destroy());
      upstream.on("error", () => {
        if (!res.headersSent)
          res.writeHead(503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: {
              message:
                "La tienda no pudo conectar con la API. Intenta de nuevo.",
            },
          }),
        );
      });
      req.pipe(upstream);
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405).end();
    const file = path.resolve(
      root,
      "." + (route === "/" ? "/index.html" : route),
    );
    if (
      path.relative(root, file).startsWith("..") ||
      !types[path.extname(file)]
    )
      return res.writeHead(404).end();
    const data = await readFile(file);
    res
      .writeHead(200, {
        "Content-Type": types[path.extname(file)],
        "X-Content-Type-Options": "nosniff",
      })
      .end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Forma · http://localhost:" + port),
);
