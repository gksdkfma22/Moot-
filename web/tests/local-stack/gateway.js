// 로컬 테스트용 Supabase 흉내: /rest/v1 → PostgREST, /auth/v1/user → JWT 확인
const http = require('http'), crypto = require('crypto');
const SECRET = 'local-test-secret-at-least-32-characters-long-xx';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function sign(p) { const h = b64({ alg: 'HS256', typ: 'JWT' }), b = b64(p); return `${h}.${b}.${crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url')}`; }
function verify(t) { const [h, b, s] = (t || '').split('.'); if (!s) return null; const ok = crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url') === s; return ok ? JSON.parse(Buffer.from(b, 'base64url')) : null; }
module.exports = { sign };
if (require.main === module) {
  http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname.startsWith('/rest/v1')) {
      const headers = { ...req.headers }; delete headers.host;
      const p = http.request({ host: '127.0.0.1', port: 3000, path: u.pathname.slice(8) + u.search, method: req.method, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
      p.on('error', (e) => { res.writeHead(502); res.end(String(e)); });
      req.pipe(p); return;
    }
    if (u.pathname === '/auth/v1/user') {
      const c = verify((req.headers.authorization || '').replace('Bearer ', ''));
      if (!c || c.role !== 'authenticated') { res.writeHead(401, { 'content-type': 'application/json' }); return res.end('{"message":"invalid"}'); }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ id: c.sub, aud: 'authenticated', role: 'authenticated', email: c.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }));
    }
    if (u.pathname.endsWith('jwks.json')) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"keys":[]}'); }
    if (u.pathname === '/auth/v1/logout') { res.writeHead(204); return res.end(); }
    res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"message":"not in local mock"}');
  }).listen(54321, () => console.log('gateway :54321'));
}
