/**
 * Anti-pattern: await each independent fetch sequentially (N× latency).
 * Both versions talk to the same in-process HTTP server (fixed server-side delay).
 */
import http from "node:http";

const N = 40;
const LATENCY_MS = 6;

function startServer() {
  let requests = 0;
  const server = http.createServer((req, res) => {
    requests += 1;
    const id = Number(new URL(req.url, "http://127.0.0.1").searchParams.get("id"));
    setTimeout(() => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id, value: id * 3 }));
    }, LATENCY_MS);
  });
  return new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        port,
        requestCount: () => requests,
      });
    });
    server.on("error", reject);
  });
}

async function fetchOne(port, id) {
  const res = await fetch(`http://127.0.0.1:${port}/item?id=${id}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const { server, port, requestCount } = await startServer();
try {
  const ids = Array.from({ length: N }, (_, i) => i + 1);
  const rows = [];
  for (const id of ids) {
    rows.push(await fetchOne(port, id));
  }
  rows.sort((a, b) => a.id - b.id);
  const sum = rows.reduce((acc, row) => acc + row.value, 0);
  console.log(JSON.stringify({ n: rows.length, sum, requests: requestCount() }));
} finally {
  await new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}
