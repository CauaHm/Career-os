/* Career OS — núcleo do laboratório (compartilhado entre o navegador e os scripts de verificação).
   Monta o programa de teste de cada linguagem e interpreta a saída.
   Exercício: { id, t, title, lang: 'rust'|'js'|'text', file, desc, starter, tests, hint, solution }
     rust/js: tests = [{ n: 'nome', c: 'corpo do teste' }]
     text:    tests = [{ n: 'o que é verificado', re: 'regex', f: 'flags', not: true? }] */
(function (root) {
  'use strict';

  /* ---------- Rust: programa com um executor de testes próprio ---------- */
  function rustProgram(ex, code) {
    const fns = ex.tests.map((t, i) => `    pub fn t${i}() {\n${t.c.replace(/^/gm, '        ')}\n    }`).join('\n');
    const list = ex.tests.map((t, i) => `        (${JSON.stringify(t.n)}, __careeros_testes::t${i} as fn()),`).join('\n');
    return `${code}

#[allow(dead_code, unused_imports, unused_variables, unused_mut, clippy::all)]
mod __careeros_testes {
    use super::*;
${fns}
}

fn main() {
    let testes: Vec<(&str, fn())> = vec![
${list}
    ];
    std::panic::set_hook(Box::new(|_| {}));
    let mut ok = 0;
    for (nome, f) in &testes {
        match std::panic::catch_unwind(*f) {
            Ok(()) => { ok += 1; println!("@@TEST ok {}", nome); }
            Err(e) => {
                let msg = if let Some(s) = e.downcast_ref::<String>() { s.clone() }
                    else if let Some(s) = e.downcast_ref::<&str>() { s.to_string() }
                    else { String::from("panic") };
                println!("@@TEST fail {}\\u{1f}{}", nome, msg.replace('\\n', " ⏎ "));
            }
        }
    }
    println!("@@SUMMARY {} {}", ok, testes.len());
}
`;
  }

  /* Interpreta stdout/stderr do programa Rust. */
  function parseRust(ex, run) {
    const out = String(run.stdout || ''), err = String(run.stderr || '');
    const results = [];
    out.split('\n').forEach(l => {
      let m = l.match(/^@@TEST ok (.+)$/);
      if (m) return results.push({ n: m[1].trim(), ok: true });
      m = l.match(/^@@TEST fail ([^\u001f]+)\u001f?(.*)$/);
      if (m) results.push({ n: m[1].trim(), ok: false, msg: m[2] });
    });
    const summary = out.match(/@@SUMMARY (\d+) (\d+)/);
    if (!summary) {
      /* não compilou (ou travou): mostra só os erros do compilador */
      const compileErr = err.split('\n').filter(l => !/^\s*(Compiling|Finished|Running|Blocking|Downloaded|Downloading)\b/.test(l)).join('\n').trim();
      return { compiled: false, results: ex.tests.map(t => ({ n: t.n, ok: false, msg: 'não executado' })), log: compileErr || run.error || 'Sem saída. O programa pode ter demorado demais.', userOut: '' };
    }
    const userOut = out.split('\n').filter(l => !/^@@(TEST|SUMMARY) /.test(l)).join('\n').trim();
    const warnings = err.split('\n').filter(l => /^warning/.test(l)).length;
    return { compiled: true, results, log: '', userOut, warnings };
  }

  /* ---------- JavaScript: roda num Worker isolado ---------- */
  function jsWorkerSource(ex, code) {
    const tests = ex.tests.map(t => `  [${JSON.stringify(t.n)}, async () => {\n${t.c}\n  }],`).join('\n');
    return `
const __log = [];
console.log = (...a) => __log.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assert falhou'); }
function assertEq(a, b, msg) { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) throw new Error((msg ? msg + ': ' : '') + 'esperado ' + B + ', obtido ' + A); }
async function assertThrows(fn, msg) { try { await fn(); } catch (e) { return e; } throw new Error(msg || 'esperava um erro'); }
let __results = [];
(async () => {
  try {
${code}
    const __tests = [
${tests}
    ];
    for (const [n, f] of __tests) {
      try { await f(); __results.push({ n, ok: true }); }
      catch (e) { __results.push({ n, ok: false, msg: String(e && e.message || e) }); }
    }
    postMessage({ compiled: true, results: __results, userOut: __log.join('\\n') });
  } catch (e) {
    postMessage({ compiled: false, results: [], log: String(e && e.stack || e), userOut: __log.join('\\n') });
  }
})();
`;
  }

  /* ---------- Texto/configuração: verificações por expressão regular ---------- */
  function checkText(ex, code) {
    const src = String(code).replace(/\r/g, '');
    const results = ex.tests.map(t => {
      let ok;
      try { ok = new RegExp(t.re, t.f == null ? 'm' : t.f).test(src); } catch (e) { ok = false; }
      if (t.not) ok = !ok;
      return { n: t.n, ok };
    });
    return { compiled: true, results, log: '', userOut: '' };
  }

  const api = { rustProgram, parseRust, jsWorkerSource, checkText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CareerLabCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
