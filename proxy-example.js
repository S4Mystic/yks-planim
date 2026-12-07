// Lyrica · Ecoli AI icin basit OpenAI-uyumlu proxy ornegi (Node.js, hic bagimlilik yok).
// Uygulama, proxyUrl'e POST yollar: { model, messages, stream: true, temperature }
// ve text/event-stream (data: {...}) veya JSON cevabi bekler.
//
// Calistirma:
//   export UPSTREAM="https://api.openai.com"   # veya baska OpenAI-uyumlu uc nokta
//   export API_KEY="sk-..."
//   node proxy-example.js
//   http://localhost:8787/v1/chat/completions
//
// Ayarlarda "Proxy adresi"ne bu proxy'nin adrese (https gereklidir, localhost haric)
// yazin ve "Proxy anahtari" ayarini bos birakin (proxy zaten kendi yetkilendirirse).

const http = require('http');
const PORT = Number(process.env.PORT || 8787);
const UPSTREAM = process.env.UPSTREAM || '';
const API_KEY = process.env.API_KEY || '';

if (!UPSTREAM) {
  console.error('UPSTREAM ortam degiskeni tanimli degil. Ornek: UPSTREAM=https://api.openai.com node proxy-example.js');
  process.exit(1);
}

function forwardPath(reqUrl) {
  // Sadece /v1/chat/completions'u ilerilet.
  const u = new URL(reqUrl, 'http://localhost');
  return u.pathname + u.search;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const isCors = req.method === 'OPTIONS';

  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');

  if (isCors) { res.writeHead(204); res.end(); return; }

  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    res.end('Method not allowed');
    return;
  }

  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', async () => {
    try {
      const upstreamUrl = UPSTREAM.replace(/\/$/, '') + forwardPath(req.url);
      const upstreamReq = http.request(upstreamUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream, application/json',
          'Authorization': API_KEY ? 'Bearer ' + API_KEY : '',
          'Content-Length': Buffer.byteLength(body)
        },
        timeout: 60000
      }, (upRes) => {
        res.writeHead(upRes.statusCode, {
          'content-type': upRes.headers['content-type'] || 'text/event-stream',
          'Access-Control-Allow-Origin': '*',
          'cache-control': 'no-cache, no-transform'
        });
        upRes.on('data', c => res.write(c));
        upRes.on('end', () => res.end());
      });
      upstreamReq.on('error', (e) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Upstream error: ' + e.message, code: 502 } }));
      });
      upstreamReq.write(body);
      upstreamReq.end();
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: e.message || 'Proxy hatasi', code: 500 } }));
    }
  });
});

server.listen(PORT, () => console.log('Lyrica proxy calisiyor http://localhost:' + PORT));
