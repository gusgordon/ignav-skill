import { readFileSync } from "node:fs";
import { createServer } from "node:http";

createServer((req, res) => {
  if (!["/", "/index.html"].includes(req.url.split("?")[0])) return res.writeHead(404).end();
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(readFileSync(new URL("./index.html", import.meta.url)));
}).listen(3000, "127.0.0.1");
