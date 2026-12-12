/* Links — tocar para copiar.
   Datos: links.json en este mismo repo, leído y escrito con la API de GitHub.
   localStorage solo guarda una copia para abrir rápido y sin conexión. */
'use strict';

const DEFAULT_REPO = 'LautaroVolcan/volcalink';
const DATA_PATH = 'links.json';
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=Links+app&description=Lee+y+escribe+links.json+en+volcalink&contents=write';
const LS = { data: 'links.data', cfg: 'links.cfg' };
const HOLD_MS = 450;

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loadJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const uid = () => Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));
const emptyData = () => ({ version: 1, links: [] });
function normalize(d) {
  const links = Array.isArray(d?.links) ? d.links : [];
  return { version: 1, links: links.filter(l => l && l.url).map(l => ({ id: String(l.id || uid()), name: String(l.name || l.url), url: String(l.url), group: String(l.group || '').trim() })) };
}
function prettyUrl(u) {
  try {
    const x = new URL(u);
    let s = x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '');
    if (x.hostname.endsWith('youtube.com') && x.searchParams.get('v')) s += '?v=' + x.searchParams.get('v');
    return s;
  } catch { return u; }
}
function fixUrl(raw) {
  let u = raw.trim().replace(/[.,;]+$/, '');
  if (!u) return null;
  if (!/^[a-z][\w+.-]*:/i.test(u)) u = 'https://' + u;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : null; } catch { return null; }
}

// ---------- Estado ----------
const state = {
  data: normalize(loadJSON(LS.data, null) || emptyData()),
  cfg: { repo: DEFAULT_REPO, ...loadJSON(LS.cfg, {}) },
  editing: false,
  query: '',
  busy: false,
};

// ---------- Render ----------
const ICON_OPEN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>';
const ICON_UP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>';
const ICON_DOWN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

function groupsOf(links) {
  const map = new Map();
  for (const l of links) { const g = l.group || 'Otros'; if (!map.has(g)) map.set(g, []); map.get(g).push(l); }
  return map;
}
function render() {
  const list = $('#list');
  const q = state.query.trim().toLowerCase();
  const all = state.data.links;
  const shown = q ? all.filter(l => (l.name + ' ' + l.url + ' ' + l.group).toLowerCase().includes(q)) : all;
  $('#search').hidden = all.length < 8 && !q;
  document.body.classList.toggle('editing', state.editing);
  $('#editBtn').textContent = state.editing ? 'Listo' : 'Editar';
  $('#editBtn').classList.toggle('on', state.editing);
  $('#addBtn').hidden = !state.editing;
  $('#hint').hidden = state.editing || !all.length;

  if (!all.length) {
    list.innerHTML = `<div class="empty">Todavía no hay links.<br><br><button class="btn primary" id="emptyAdd" type="button">Agregar el primero</button></div>`;
    $('#emptyAdd').onclick = () => { state.editing = true; render(); openEditor(); };
    return;
  }
  if (!shown.length) { list.innerHTML = `<div class="empty">Nada coincide con “${esc(state.query)}”.</div>`; return; }

  list.innerHTML = [...groupsOf(shown)].map(([g, items]) => `
    <section class="group">
      <h2 class="group-title">${esc(g)}</h2>
      <div class="cards">${items.map((l, i) => `
        <div class="card" data-id="${esc(l.id)}">
          <button class="copy" type="button" aria-label="Copiar ${esc(l.name)}">
            <span class="name">${esc(l.name)}</span>
            <span class="url">${esc(prettyUrl(l.url))}</span>
          </button>
          <div class="side">${state.editing && !q ? `
            <button class="ctrl" type="button" data-move="-1" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>${ICON_UP}</button>
            <button class="ctrl" type="button" data-move="1" aria-label="Bajar" ${i === items.length - 1 ? 'disabled' : ''}>${ICON_DOWN}</button>` : `
            <a class="open" href="${esc(l.url)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(l.name)}">${ICON_OPEN}</a>`}
          </div>
        </div>`).join('')}
      </div>
    </section>`).join('');
}

// ---------- Copiar ----------
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(ta); ta.select(); ta.setSelectionRange(0, t.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove(); return ok;
  }
}
let toastT;
function toast(msg, bad = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('bad', bad); t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), bad ? 3500 : 1600);
}

// Mantener apretado: se mide entre pointerdown y click, así la copia ocurre
// dentro del gesto del usuario (iOS no deja copiar desde un timer).
let press = { el: null, t: 0, x: 0, y: 0 };
const list = $('#list');
list.addEventListener('pointerdown', e => {
  const b = e.target.closest('.copy'); if (!b || state.editing) return;
  press = { el: b, t: performance.now(), x: e.clientX, y: e.clientY };
  b.classList.add('holding');
});
const endHold = () => { press.el?.classList.remove('holding'); };
list.addEventListener('pointermove', e => {
  if (press.el && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { endHold(); press = { el: null, t: 0 }; }
});
list.addEventListener('pointerup', endHold);
list.addEventListener('pointercancel', () => { endHold(); press = { el: null, t: 0 }; });
list.addEventListener('contextmenu', e => { if (e.target.closest('.copy')) e.preventDefault(); });

list.addEventListener('click', async e => {
  const card = e.target.closest('.card'); if (!card) return;
  const link = state.data.links.find(l => l.id === card.dataset.id); if (!link) return;
  const mv = e.target.closest('[data-move]');
  if (mv) { move(link.id, +mv.dataset.move); return; }
  if (!e.target.closest('.copy')) return;
  if (state.editing) { openEditor(link); return; }
  const held = press.el === e.target.closest('.copy') && performance.now() - press.t >= HOLD_MS;
  press = { el: null, t: 0 };
  const text = held ? `${link.name}: ${link.url}` : link.url;
  const ok = await copyText(text);
  if (!ok) { toast('No se pudo copiar', true); return; }
  card.classList.add('copied'); setTimeout(() => card.classList.remove('copied'), 900);
  toast(held ? `Copiado con nombre · ${link.name}` : `Copiado · ${link.name}`);
  navigator.vibrate?.(12);
});

$('#search').addEventListener('input', e => { state.query = e.target.value; render(); });

// ---------- GitHub ----------
function b64enc(str) { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
function b64dec(b64) { const s = atob(b64.replace(/\s/g, '')); return new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0))); }
function headers(extra = {}) {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...extra };
  if (state.cfg.token) h.Authorization = `Bearer ${state.cfg.token}`;
  return h;
}
const apiUrl = () => `https://api.github.com/repos/${state.cfg.repo}/contents/${DATA_PATH}`;
function ghError(status, writing) {
  if (status === 401) return 'Token inválido o vencido';
  if (status === 403) return writing ? 'El token no puede escribir en el repo' : 'GitHub limitó las consultas, probá en un rato';
  if (status === 404) return writing ? 'El token no tiene acceso al repo' : 'No encuentro el repo o links.json';
  return `GitHub respondió ${status}`;
}
async function pull() {
  const r = await fetch(apiUrl(), { cache: 'no-store', headers: headers() });
  if (r.status === 404 && state.cfg.token) return { data: emptyData(), sha: null };
  if (!r.ok) throw new Error(ghError(r.status, false));
  const j = await r.json();
  return { data: normalize(JSON.parse(b64dec(j.content))), sha: j.sha };
}
function apply(data) { state.data = data; saveJSON(LS.data, data); render(); }
function setSync(st, msg = '') {
  const d = $('#syncDot'); d.dataset.state = st;
  $('#syncBtn').title = msg || ({ ok: 'Actualizado', busy: 'Actualizando…', err: 'Error', idle: '' }[st] || '');
}

async function load() {
  if (state.busy) return;
  setSync('busy');
  try { const { data } = await pull(); apply(data); setSync('ok'); }
  catch (e) {
    // Sin token, si la API falla (límite de consultas), uso la copia publicada en Pages.
    if (!state.cfg.token) {
      try { const r = await fetch(`${DATA_PATH}?t=${Date.now()}`, { cache: 'no-store' }); if (r.ok) { apply(normalize(await r.json())); setSync('ok'); return; } } catch {}
    }
    setSync('err', navigator.onLine ? e.message : 'Sin conexión');
  }
}

// Cada cambio es una función que se aplica sobre la última versión remota:
// así dos dispositivos editando no se pisan (si hay conflicto, reintenta).
async function commit(fn, message) {
  if (!state.cfg.token) { openSettings('Para editar, conectá el token una vez en este dispositivo.'); return false; }
  const prev = state.data;
  state.data = fn(clone(prev)); render();
  state.busy = true; setSync('busy');
  try {
    for (let attempt = 0; ; attempt++) {
      const { data: remote, sha } = await pull();
      const next = fn(clone(remote));
      const r = await fetch(apiUrl(), {
        method: 'PUT', headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ message, content: b64enc(JSON.stringify(next, null, 2) + '\n'), ...(sha ? { sha } : {}) }),
      });
      if ((r.status === 409 || r.status === 422) && attempt < 2) continue;
      if (!r.ok) throw new Error(ghError(r.status, true));
      apply(next); setSync('ok');
      return true;
    }
  } catch (e) {
    apply(prev);
    const msg = navigator.onLine ? e.message : 'Sin conexión: no se guardó';
    setSync('err', msg); toast(msg, true);
    return false;
  } finally { state.busy = false; }
}

function move(id, dir) {
  const swap = d => {
    const i = d.links.findIndex(l => l.id === id); if (i < 0) return d;
    const g = d.links[i].group;
    let j = i + dir;
    while (j >= 0 && j < d.links.length && d.links[j].group !== g) j += dir;
    if (j < 0 || j >= d.links.length) return d;
    [d.links[i], d.links[j]] = [d.links[j], d.links[i]];
    return d;
  };
  const name = state.data.links.find(l => l.id === id)?.name || id;
  commit(swap, `Links: mover ${name}`);
}

// ---------- Editor ----------
const editor = $('#editor');
let editingId = null;
function openEditor(link = null) {
  editingId = link?.id || null;
  $('#editorTitle').textContent = link ? 'Editar link' : 'Nuevo link';
  $('#fName').value = link?.name || '';
  $('#fUrl').value = link?.url || '';
  $('#fGroup').value = link?.group || '';
  $('#fErr').textContent = '';
  const del = $('#fDelete'); del.hidden = !link; del.classList.remove('confirm'); del.textContent = 'Borrar';
  $('#groupList').innerHTML = [...new Set(state.data.links.map(l => l.group).filter(Boolean))].map(g => `<option value="${esc(g)}">`).join('');
  editor.showModal();
  if (!link) setTimeout(() => $('#fName').focus(), 50);
}
$('#editorForm').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#fName').value.trim();
  const url = fixUrl($('#fUrl').value);
  const group = $('#fGroup').value.trim();
  if (!name) { $('#fErr').textContent = 'Falta el nombre'; return; }
  if (!url) { $('#fErr').textContent = 'Esa URL no parece válida'; return; }
  const id = editingId || uid();
  const item = { id, name, url, group };
  editor.close();
  const isNew = !editingId;
  const ok = await commit(d => {
    const i = d.links.findIndex(l => l.id === id);
    if (i >= 0) d.links[i] = item; else d.links.push(item);
    return d;
  }, `Links: ${isNew ? 'agregar' : 'editar'} ${name}`);
  if (ok) toast(isNew ? `Agregado · ${name}` : `Guardado · ${name}`);
});
$('#fDelete').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = '¿Seguro?'; return; }
  const id = editingId, name = $('#fName').value;
  editor.close();
  const ok = await commit(d => { d.links = d.links.filter(l => l.id !== id); return d; }, `Links: borrar ${name}`);
  if (ok) toast(`Borrado · ${name}`);
});

// ---------- Ajustes ----------
const settings = $('#settings');
$('#tokenLink').href = TOKEN_URL;
function openSettings(intro) {
  $('#cfgRepo').value = state.cfg.repo || DEFAULT_REPO;
  $('#cfgToken').value = state.cfg.token || '';
  $('#cfgStatus').textContent = intro || (state.cfg.token ? 'Conectado: podés editar desde este dispositivo.' : 'Sin token: solo lectura.');
  settings.showModal();
}
$('#settingsBtn').addEventListener('click', () => openSettings());
$('#syncBtn').addEventListener('click', () => load());
$('#cfgSave').addEventListener('click', async () => {
  const repo = $('#cfgRepo').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  const token = $('#cfgToken').value.replace(/[\s​-‍﻿"'`]/g, '').replace(/^Bearer/i, '');
  const st = $('#cfgStatus');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { st.textContent = 'Repo con formato usuario/repo'; return; }
  if (!token) { st.textContent = 'Falta el token'; return; }
  st.textContent = 'Probando…';
  try {
    // Verifica que el token pueda escribir, no solo leer.
    const r = await fetch(`https://api.github.com/repos/${repo}`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(ghError(r.status, true));
    const j = await r.json();
    if (j.permissions && !j.permissions.push) throw new Error('El token no tiene permiso de escritura');
    state.cfg = { repo, token }; saveJSON(LS.cfg, state.cfg);
    st.textContent = 'Conectado ✓';
    await load();
    setTimeout(() => settings.close(), 600);
  } catch (e) { st.textContent = navigator.onLine ? e.message : 'Sin conexión'; }
});
$('#forgetBtn').addEventListener('click', () => {
  state.cfg = { repo: state.cfg.repo || DEFAULT_REPO }; saveJSON(LS.cfg, state.cfg);
  $('#cfgToken').value = ''; $('#cfgStatus').textContent = 'Token borrado de este dispositivo.';
});

// ---------- Generales ----------
for (const d of [editor, settings]) {
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
}
$('#editBtn').addEventListener('click', () => { state.editing = !state.editing; render(); });
$('#addBtn').addEventListener('click', () => openEditor());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
addEventListener('online', load);

render();
load();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
