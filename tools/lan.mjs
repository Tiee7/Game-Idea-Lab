// Optional two-player rooms for a trusted local network. No persistent data.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url)),
  rooms = new Map();
const token = (n) => randomBytes(n).toString("hex");
const files = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".txt": "text/plain",
  ".md": "text/plain",
};
function command({ mode, id, key, ticket, msg }) {
  if (typeof id !== "string" || !/^[a-z-]{1,32}$/.test(id)) return;
  if (mode === "host") {
    if (rooms.size >= 128) return;
    const code = token(5);
    const room = { id, users: [token(18)], queue: [[], []], seen: [Date.now(), Date.now()] };
    rooms.set(code, room);
    return { code, ticket: room.users[0] };
  }
  const room = rooms.get(key);
  if (!room || room.id !== id) return;
  if (mode === "join" && room.users.length === 1) {
    room.users.push(token(18));
    room.seen[1] = Date.now();
    return { code: key, ticket: room.users[1] };
  }
  const n = room.users.indexOf(ticket);
  if (n < 0) return;
  room.seen[n] = Date.now();
  if (mode === "exit") {
    rooms.delete(key);
    return {};
  }
  if (
    mode === "put" &&
    room.users.length === 2 &&
    msg &&
    typeof msg === "object" &&
    !Array.isArray(msg) &&
    JSON.stringify(msg).length <= 4096 &&
    room.queue[1 - n].length < 64
  ) {
    room.queue[1 - n].push(msg);
    return {};
  }
  if (mode === "poll") return { connected: room.users.length === 2, msgs: room.queue[n].splice(0) };
}
setInterval(() => {
  for (const [key, r] of rooms) {
    if (Date.now() - Math.min(...r.seen) > (r.users.length === 2 ? 45000 : 180000)) rooms.delete(key);
  }
}, 5000).unref();
const server = createServer(async (req, res) => {
  const send = (code, content = "", type = "text/plain") => {
    res.writeHead(code, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    });
    res.end(content);
  };
  try {
    if (req.method === "POST") {
      if (
        req.url !== "/room" ||
        req.headers.origin !== "http://" + req.headers.host ||
        req.headers["content-type"] !== "application/json"
      )
        return send(403);
      let raw = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        raw += part;
        if (raw.length > 8192) return send(413);
      }
      const data = command(JSON.parse(raw));
      return data ? send(200, JSON.stringify(data), "application/json") : send(400);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(405);
    let p = new URL(req.url, "http://localhost").pathname;
    if (p.endsWith("/")) p += "index.html";
    const ext = extname(p);
    if (
      !files[ext] ||
      !(
        p.startsWith("/apps/") ||
        /^\/(ideas|genes|taxonomy|cases)\/[\w-]+\.json$/.test(p) ||
        ["/index.html", "/LICENSE.md"].includes(p)
      )
    )
      return send(404);
    const path = await realpath(resolve(root, "." + p));
    if (!path.startsWith(root) || path !== resolve(root, "." + p)) return send(404);
    let content = await readFile(path);
    if (ext === ".html")
      content = content.toString().replace("<title>", '<meta name="lab-relay" content="1"><title>');
    send(
      200,
      content,
      files[ext] + ([".html", ".txt", ".md", ".js", ".css"].includes(ext) ? "; charset=utf-8" : ""),
    );
  } catch {
    send(404);
  }
});
server.listen(Number(process.argv[2] ?? 3000), process.argv[3] || "127.0.0.1", () =>
  console.log("Game Idea Lab", server.address().port),
);
