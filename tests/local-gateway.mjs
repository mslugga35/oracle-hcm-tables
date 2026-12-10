// Local stand-in for the Supabase API gateway: maps /rest/v1/* to a bare PostgREST. LOOPBACK ONLY.
//   node tests/local-gateway.mjs <listenPort> <postgrestPort>
import http from 'node:http';
const [listen, upstream] = process.argv.slice(2).map(Number);
http.createServer((req, res) => {
  const p = req.url.startsWith('/rest/v1/') ? req.url.slice('/rest/v1'.length) : null;
  if (!p) { res.statusCode = 404; return res.end('{}'); }
  const u = http.request({ host: '127.0.0.1', port: upstream, path: p, method: req.method, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers); r.pipe(res);
  });
  u.on('error', () => { res.statusCode = 502; res.end('{}'); });
  req.pipe(u);
}).listen(listen, '127.0.0.1', () => console.log('gateway up on', listen));
