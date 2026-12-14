import { getLessonText } from './lessons.js';

let C;
let data = null;
let erro = false;

const ABAS = [['fatos', 'Fatos'], ['pares', 'Pares'], ['atencao', 'Atenção'], ['simulados', 'Simulados']];

export function initCola(ctx) {
  C = ctx;
  C.registerDoc('cola', { sei: {} });
  C.EXT.cola = renderCola;
}

const ui = () => Object.assign({ aba: 'fatos', modo: 'ler', tema: '', ocultar: false, busca: '' }, C.local.get('colaUi') || {});
const setUi = (p) => C.local.set('colaUi', Object.assign(ui(), p));
const sei = () => { const d = C.getDoc('cola'); d.sei = d.sei || {}; return d.sei; };

function md(t) {
  return C.esc(t || '').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');
}

function norm(t) {
  return (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

async function carregar(v) {
  try {
    data = JSON.parse(await getLessonText('aulas/cola.json'));
    erro = false;
  } catch (e) {
    erro = true;
  }
  if (v.classList.contains('on')) renderCola(v);
}

function renderCola(v) {
  if (!data) {
    v.innerHTML = `<div class="vhead"><h1>Cola da prova</h1><p class="muted">${erro ? 'Não consegui carregar a cola. Confira a internet e abra de novo.' : 'Carregando…'}</p></div>`;
    if (!erro) carregar(v);
    return;
  }
  const u = ui();
  const fatos = data.fatos.filter((f) => !f.tri);
  const feitos = fatos.filter((f) => sei()[f.id]).length;
  const pct = fatos.length ? Math.round(feitos / fatos.length * 100) : 0;
  const busca = u.aba === 'fatos' || u.aba === 'pares';
  v.innerHTML = `<div class="vhead"><h1>Cola da prova</h1><p class="muted">Pegadinhas e confusões clássicas da SAA-C03 para reler na véspera.</p></div>
  <div class="card cola-prog"><div class="row between"><span class="k">Fatos que você já sabe</span><span class="num small">${feitos} de ${fatos.length}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>
  <div class="cola-bar">
    <div class="seg" role="group" aria-label="Seção da cola">${ABAS.map(([k, n]) => `<button type="button" data-aba="${k}" aria-pressed="${u.aba === k}">${n}</button>`).join('')}</div>
    ${busca ? `<div class="seg" role="group" aria-label="Modo"><button type="button" data-modo="ler" aria-pressed="${u.modo === 'ler'}">Ler</button><button type="button" data-modo="treinar" aria-pressed="${u.modo === 'treinar'}">Treinar</button></div>` : ''}
  </div>
  ${busca ? `<input type="text" class="cola-busca" id="colaBusca" placeholder="Buscar serviço ou palavra-chave" value="${C.esc(u.busca)}" aria-label="Buscar na cola">` : ''}
  ${u.aba === 'fatos' ? filtrosFatos(u, fatos) : ''}
  ${busca && u.modo === 'treinar' ? '<p class="small muted">Leia o cenário, responda de cabeça e toque para conferir.</p>' : ''}
  <div id="colaLista" class="cola-lista"></div>`;
  v.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { setUi({ aba: b.dataset.aba }); renderCola(v); });
  v.querySelectorAll('[data-modo]').forEach((b) => b.onclick = () => { setUi({ modo: b.dataset.modo }); renderCola(v); });
  v.querySelectorAll('[data-tema]').forEach((b) => b.onclick = () => { setUi({ tema: b.dataset.tema }); renderCola(v); });
  const oc = v.querySelector('#colaOcultar');
  if (oc) oc.onchange = () => { setUi({ ocultar: oc.checked }); renderLista(v); };
  const bs = v.querySelector('#colaBusca');
  if (bs) bs.oninput = () => { setUi({ busca: bs.value }); renderLista(v); };
  renderLista(v);
}

function filtrosFatos(u, fatos) {
  const cont = {};
  fatos.forEach((f) => { cont[f.t] = (cont[f.t] || 0) + 1; });
  const chips = [['', 'Todos', fatos.length]].concat(Object.entries(data.temas).filter(([k]) => cont[k]).map(([k, t]) => [k, t[0], cont[k]]));
  return `<div class="cola-chips" role="group" aria-label="Tema">${chips.map(([k, n, c]) => `<button type="button" class="chip" data-tema="${k}" aria-pressed="${u.tema === k}"${k ? ` style="--c:${data.temas[k][1]}"` : ''}>${k ? '<span class="dot"></span>' : ''}${C.esc(n)} <span class="num muted">${c}</span></button>`).join('')}</div>
  <label class="row small cola-oc"><input type="checkbox" id="colaOcultar"${u.ocultar ? ' checked' : ''}> Esconder os que já sei</label>`;
}

function renderLista(v) {
  const u = ui();
  const el = v.querySelector('#colaLista');
  if (!el) return;
  if (u.aba === 'pares') el.innerHTML = listaPares(u);
  else if (u.aba === 'atencao') el.innerHTML = listaAtencao(u);
  else if (u.aba === 'simulados') el.innerHTML = simulados();
  else el.innerHTML = listaFatos(u);
  el.querySelectorAll('[data-ver]').forEach((b) => b.onclick = () => {
    const card = b.closest('.cola-card');
    card.classList.add('aberto');
    b.remove();
  });
  el.querySelectorAll('[data-sei]').forEach((b) => b.onclick = () => {
    const s = sei();
    const id = b.dataset.sei;
    if (s[id]) delete s[id]; else s[id] = C.dkey();
    C.save('cola');
    if (u.ocultar && s[id] && u.aba === 'fatos') renderCola(v);
    else { b.setAttribute('aria-pressed', String(!!s[id])); b.textContent = s[id] ? '✓ Já sei' : 'Já sei'; b.closest('.cola-card').classList.toggle('sabido', !!s[id]); atualizaProg(v); }
  });
}

function atualizaProg(v) {
  const fatos = data.fatos.filter((f) => !f.tri);
  const feitos = fatos.filter((f) => sei()[f.id]).length;
  const p = v.querySelector('.cola-prog');
  if (!p) return;
  p.querySelector('.num').textContent = `${feitos} de ${fatos.length}`;
  p.querySelector('.bar i').style.width = `${fatos.length ? Math.round(feitos / fatos.length * 100) : 0}%`;
}

function casa(u, ...txt) {
  const q = norm(u.busca).trim();
  if (!q) return true;
  const alvo = norm(txt.join(' '));
  return q.split(/\s+/).every((p) => alvo.includes(p));
}

function cardFato(f, u, treino) {
  const t = data.temas[f.t] || ['', 'var(--acc)'];
  const s = !!sei()[f.id];
  return `<article class="card accent cola-card${treino ? ' treino' : ''}${s ? ' sabido' : ''}" style="--c:${f.a ? 'var(--warn)' : t[1]}">
    <div class="row"><span class="pill dom" style="--c:${t[1]}">${C.esc(t[0])}</span>${f.a ? '<span class="pill warn">Já errou em simulado</span>' : ''}${f.tri ? '<span class="pill">Baixa prioridade</span>' : ''}</div>
    <h3>${md(f.q)}</h3>
    <div class="cola-resp"><p>${md(f.r)}</p>${f.n ? `<p class="cola-nota"><span class="k">Pegadinha</span>${md(f.n)}</p>` : ''}</div>
    <div class="row between">${treino ? '<button type="button" class="btn sm primary" data-ver>Ver resposta</button>' : '<span></span>'}<button type="button" class="btn sm ghost cola-sei" data-sei="${f.id}" aria-pressed="${s}">${s ? '✓ Já sei' : 'Já sei'}</button></div>
  </article>`;
}

function listaFatos(u) {
  const treino = u.modo === 'treinar';
  const l = data.fatos.filter((f) => !f.tri && (!u.tema || f.t === u.tema) && (!u.ocultar || !sei()[f.id]) && casa(u, f.q, f.r, f.n, (data.temas[f.t] || [''])[0]));
  if (!l.length) return `<p class="empty">${u.ocultar && !u.busca ? 'Você já marcou todos deste tema como sabidos. 🎉' : 'Nada encontrado.'}</p>`;
  return l.map((f) => cardFato(f, u, treino)).join('');
}

function listaPares(u) {
  const treino = u.modo === 'treinar';
  const l = data.pares.filter((p) => casa(u, p.n, ...p.op.flat()));
  if (!l.length) return '<p class="empty">Nada encontrado.</p>';
  return l.map((p) => `<article class="card cola-card cola-par${treino ? ' treino' : ''}">
    <h3>${md(p.n)}</h3>
    <div class="cola-ops" style="--n:${p.op.length}">${p.op.map(([a, b]) => `<div class="cola-op"><strong>${C.esc(a)}</strong><span class="cola-resp">${md(b)}</span></div>`).join('')}</div>
    ${treino ? '<div class="row"><button type="button" class="btn sm primary" data-ver>Ver diferença</button></div>' : ''}
  </article>`).join('');
}

function listaAtencao(u) {
  const alerta = data.fatos.filter((f) => f.a);
  const tri = data.fatos.filter((f) => f.tri);
  return `<section class="cola-sec"><h2>Erros que se repetem</h2><p class="small muted">Fixe estes antes de tudo.</p>${alerta.map((f) => cardFato(f, u, false)).join('')}</section>
  <section class="cola-sec"><h2>Gabaritos duvidosos</h2><p class="small muted">Questões de simulado em que o gabarito oficial está errado ou desatualizado.</p>${data.duvidosos.map((d) => `<article class="card accent" style="--c:var(--bad)"><h3>${md(d.q)}</h3><p>${md(d.r)}</p></article>`).join('')}</section>
  <section class="cola-sec"><h2>Trivia de baixa prioridade</h2><p class="small muted">Saber que existe, sem gastar muito tempo.</p>${tri.map((f) => cardFato(f, u, false)).join('')}</section>`;
}

function simulados() {
  const s = data.simulados;
  const linha = (n, p, cor, txt, extra) => `<div class="mbar"><span class="n"><span>${C.esc(n)}</span></span><div class="bar cola-meta" style="--c:${cor}"><i style="width:${p}%"></i></div><span class="num small" style="text-align:right">${txt}</span></div>${extra ? `<p class="small muted cola-extra">${C.esc(extra)}</p>` : ''}`;
  const cor = (p) => (p >= 72 ? 'var(--ok)' : p >= 65 ? 'var(--warn)' : 'var(--bad)');
  return `<article class="card"><span class="k">Evolução</span><h3>Resultados dos simulados</h3><p class="small muted">A linha marca 72%, a nota de corte (720/1000).</p><div class="mbars">${s.lista.map(([n, p, ex]) => linha(n, p, cor(p), `${String(p).replace('.', ',')}%`, ex)).join('')}</div></article>
  <article class="card"><span class="k">Simulado final</span><h3>Acertos por domínio</h3><div class="mbars">${s.dom.map(([n, a, t]) => { const p = Math.round(a / t * 100); return linha(n, p, cor(p), `${a}/${t}`); }).join('')}</div></article>
  <article class="card accent" style="--c:var(--warn)"><span class="k">Leitura dos erros</span><p>${md(s.obs)}</p></article>`;
}
