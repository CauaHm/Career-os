/* Executa código Rust do laboratório no Rust Playground oficial (play.rust-lang.org).
   Passa pelo servidor para não depender de CORS no navegador. Só repassa o código do exercício;
   nada do usuário (código de sincronização, progresso) é enviado. */
const MAX_CODE = 64 * 1024;
const PLAYGROUND = 'https://play.rust-lang.org';

const send = (res, status, body) => { res.setHeader('Cache-Control', 'no-store'); res.status(status).json(body); };

async function call(path, payload, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(PLAYGROUND + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'career-os-lab' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { /* não é JSON */ }
    return { status: r.status, json, text };
  } finally { clearTimeout(timer); }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method-not-allowed' }); }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const code = typeof body.code === 'string' ? body.code : '';
  if (!code || code.length > MAX_CODE) return send(res, 400, { error: 'invalid-code' });

  try {
    /* API atual do Playground */
    const r = await call('/execute', { channel: 'stable', mode: 'debug', edition: '2021', crateType: 'bin', tests: false, code, backtrace: false }, 25000);
    if (r.status === 200 && r.json && typeof r.json.stdout === 'string') {
      return send(res, 200, { ok: !!r.json.success, stdout: r.json.stdout, stderr: r.json.stderr || '' });
    }
    /* API antiga, ainda usada pelo mdBook */
    const o = await call('/evaluate.json', { version: 'stable', optimize: '0', edition: '2021', code }, 25000);
    if (o.status === 200 && o.json) return send(res, 200, { ok: !o.json.error, stdout: o.json.result || '', stderr: o.json.error || '' });
    return send(res, 502, { error: 'playground-unavailable', status: r.status });
  } catch (e) {
    return send(res, 504, { error: e && e.name === 'AbortError' ? 'timeout' : 'playground-unreachable' });
  }
};
