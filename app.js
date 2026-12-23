'use strict';

const STORAGE_KEY = 'sideout-coach-data-v1';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const todayISO = () => new Date().toISOString().slice(0, 10);
const dateObj = value => {
  const [year, month, day] = String(value || todayISO()).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
};
const fmtDate = (value, options = { day: 'numeric', month: 'long' }) => dateObj(value).toLocaleDateString('cs-CZ', options);
const dayShort = value => dateObj(value).toLocaleDateString('cs-CZ', { weekday: 'short' }).replace('.', '').toUpperCase();
const initials = name => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toLocaleUpperCase('cs-CZ')).join('') || ' hráč';
const roleNames = { setter: 'Nahrávač', outside: 'Smečař', opposite: 'Univerzál', middle: 'Blokař', libero: 'Libero' };
const positionKeys = Object.keys(roleNames);

function seedData() {
  const players = [
    {id:'p1',number:3,name:'Adam Novotný',role:'setter',status:'active',serve:82,attack:71,receive:78,blocks:24},
    {id:'p2',number:7,name:'Matěj Dvořák',role:'outside',status:'active',serve:76,attack:84,receive:73,blocks:31},
    {id:'p3',number:11,name:'Filip Černý',role:'opposite',status:'active',serve:79,attack:88,receive:61,blocks:28},
    {id:'p4',number:5,name:'Tomáš Procházka',role:'middle',status:'active',serve:68,attack:75,receive:58,blocks:46},
    {id:'p5',number:9,name:'David Svoboda',role:'libero',status:'active',serve:65,attack:28,receive:93,blocks:4},
    {id:'p6',number:14,name:'Jakub Kučera',role:'outside',status:'active',serve:73,attack:81,receive:79,blocks:25},
    {id:'p7',number:2,name:'Lukáš Veselý',role:'middle',status:'active',serve:71,attack:77,receive:55,blocks:42},
    {id:'p8',number:12,name:'Ondřej Marek',role:'setter',status:'rest',serve:80,attack:60,receive:75,blocks:18},
    {id:'p9',number:16,name:'Petr Blažek',role:'opposite',status:'active',serve:74,attack:79,receive:59,blocks:22}
  ];
  const now = new Date();
  const inDays = n => { const d = new Date(now); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  return {
    teamName: 'VK Orion Praha', season: '2026/27', players,
    matches: [
      {id:'m1',date:inDays(-12),time:'18:00',opponent:'VK Příbram',venue:'Domácí hala',home:true,our:3,their:1,status:'played',sets:'25:21, 22:25, 25:18, 25:20'},
      {id:'m2',date:inDays(-19),time:'16:30',opponent:'TJ Sokol Brno',venue:'Sportovní hala',home:false,our:2,their:3,status:'played',sets:'25:22, 21:25, 25:19, 20:25, 12:15'},
      {id:'m3',date:inDays(3),time:'17:30',opponent:'VK Meteor',venue:'Hala Orion',home:true,our:0,their:0,status:'upcoming',sets:''},
      {id:'m4',date:inDays(10),time:'15:00',opponent:'SK Kometa',venue:'Sportovní hala',home:false,our:0,their:0,status:'upcoming',sets:''}
    ],
    trainings: [
      {id:'t1',date:inDays(0),time:'18:00',duration:105,title:'Příjem a první kontakt',focus:'Technika',location:'Hala Orion',notes:'Stabilita příjmu, komunikace a přechod do útoku.'},
      {id:'t2',date:inDays(2),time:'17:30',duration:90,title:'Blok a obrana v poli',focus:'Obrana',location:'Hala Orion',notes:'Práce dvojbloku, čtení nahrávače a obranné postavení.'},
      {id:'t3',date:inDays(5),time:'10:00',duration:120,title:'Zápasové herní situace',focus:'Taktika',location:'Hala Orion',notes:'Modelované koncovky setů a servis na konkrétní zóny.'},
      {id:'t4',date:inDays(7),time:'18:00',duration:90,title:'Servis a útok',focus:'Útok',location:'Hala Orion',notes:'Variabilita servisu a zakončení z krajních zón.'}
    ],
    tactics: {
      selectedPlayerId:'p1',
      positions:{p1:{x:86,y:79},p2:{x:61,y:65},p3:{x:86,y:65},p4:{x:61,y:80},p5:{x:73,y:88},p6:{x:73,y:65}},
      preset:'Příjem podání', note:'Libero přebírá hlavní prostor v zadní části. Nahrávač se stahuje k pravé straně.'
    },
    events: []
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedData();
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.players) || !Array.isArray(data.matches) || !Array.isArray(data.trainings)) return seedData();
    return { ...seedData(), ...data, tactics: { ...seedData().tactics, ...(data.tactics || {}) } };
  } catch (error) {
    console.warn('SIDEOUT: uložená data se nepodařilo načíst.', error);
    return seedData();
  }
}
let state = loadData();
let currentView = 'overview';
let teamSearch = '';
let roleFilter = 'all';
let selectedMatchId = state.matches.find(match => match.status === 'upcoming')?.id || state.matches[0]?.id || null;
let selectedCourtPointer = null;

function saveData() {
  try {
    // Keep add-on modules' data when the main workspace saves its own state.
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    for (const key of ['drills', 'scouting', 'attendance']) {
      if (state[key] === undefined && stored[key] !== undefined) state[key] = stored[key];
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $('#sidebar-team-name').textContent = state.teamName;
    const season = $('.season-pill'); if (season) season.innerHTML = `<span class="season-dot"></span> SEZÓNA ${esc(state.season || '—')}`;
    const sideSeason = $('.club-info small'); if (sideSeason) sideSeason.textContent = `Sezóna ${state.season || '—'}`;
  } catch (error) {
    toast('Nepodařilo se uložit data. Zkus uvolnit místo v prohlížeči.', 'error');
  }
}
function toast(message, type = 'success') {
  const node = document.createElement('div');
  node.className = `toast ${type === 'error' ? 'error' : ''}`;
  node.textContent = message;
  $('#toast-root').append(node);
  setTimeout(() => node.remove(), 3200);
}
function pageHead(kicker, title, description, actions = '') {
  return `<div class="page-head"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div><div class="head-actions">${actions}</div></div>`;
}
function panelHead(title, subtitle = '', action = '') {
  return `<div class="panel-head"><div><h2 class="panel-title">${esc(title)}</h2>${subtitle ? `<div class="panel-subtitle">${esc(subtitle)}</div>` : ''}</div>${action}</div>`;
}
function getUpcomingMatches() { return state.matches.filter(m => m.status === 'upcoming').sort((a,b) => a.date.localeCompare(b.date)); }
function getPlayedMatches() { return state.matches.filter(m => m.status === 'played').sort((a,b) => b.date.localeCompare(a.date)); }
function activePlayers() { return state.players.filter(p => p.status === 'active'); }
function getWins() { return getPlayedMatches().filter(m => m.our > m.their).length; }
function getLosses() { return getPlayedMatches().filter(m => m.our < m.their).length; }
function currentPlayer(id) { return state.players.find(p => p.id === id); }
function roleLabel(role) { return roleNames[role] || 'Hráč'; }
function dateParts(date) { const d = dateObj(date); return {day:d.getDate(), month:d.toLocaleDateString('cs-CZ',{month:'short'}).replace('.','').toUpperCase(), weekday:dayShort(date)}; }
function formatMatchResult(match) { return `${match.our} : ${match.their}`; }
function render() {
  const names = {overview:'Přehled',tactics:'Taktická tabule',team:'Tým a hráči',matches:'Zápasy',training:'Tréninky',analytics:'Analýza'};
  $('#breadcrumb-current').textContent = names[currentView] || 'Přehled';
  $$('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.view === currentView));
  const renderers = {overview:renderOverview,tactics:renderTactics,team:renderTeam,matches:renderMatches,training:renderTraining,analytics:renderAnalytics};
  $('#view').innerHTML = (renderers[currentView] || renderOverview)();
  $('#sidebar').classList.remove('open');
  if (currentView === 'tactics') bindCourtInteractions();
}

function renderOverview() {
  const upcoming = getUpcomingMatches()[0];
  const nextTraining = [...state.trainings].sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time)).find(t => t.date >= todayISO());
  const active = activePlayers().length;
  const weekStart = new Date(); weekStart.setHours(0,0,0,0);
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate()+7);
  const thisWeek = state.trainings.filter(t => dateObj(t.date) >= weekStart && dateObj(t.date) < weekEnd).length;
  const matchesPlayed = getPlayedMatches().length;
  const actions = `<button class="btn" data-action="open-modal" data-modal="training">＋ Naplánovat trénink</button><button class="btn btn-primary" data-action="open-modal" data-modal="match">＋ Přidat zápas</button>`;
  const nextHtml = upcoming ? `<div class="panel next-match"><div class="eyebrow">DALŠÍ ZÁPAS · ${esc(fmtDate(upcoming.date,{day:'numeric',month:'long'}).toUpperCase())}</div><h2 class="panel-title">Připravit tým na další výzvu</h2><div class="match-meta">◷ ${esc(upcoming.time)} <span>·</span> ${esc(upcoming.venue)}</div><div class="match-versus"><div class="team-badge">${esc(initials(state.teamName))}</div><span class="versus-word">VS</span><div class="team-badge opponent-badge">${esc(initials(upcoming.opponent))}</div><strong style="font-size:11px">${esc(upcoming.opponent)}</strong></div><div class="next-match-bottom"><small>${upcoming.home ? 'Domácí utkání' : 'Venkovní utkání'}</small><button class="btn btn-primary btn-small" data-action="open-match" data-id="${esc(upcoming.id)}">Otevřít zápas →</button></div></div>` : `<div class="panel next-match"><div class="eyebrow">DALŠÍ ZÁPAS</div><h2 class="panel-title">Zatím nemáš naplánovaný zápas.</h2><p class="match-meta">Přidej utkání a měj vše připravené na jednom místě.</p><div style="margin-top:24px"><button class="btn btn-primary btn-small" data-action="open-modal" data-modal="match">＋ Přidat zápas</button></div></div>`;
  const schedule = `<div class="panel">${panelHead('Nejbližší program','Co tým čeká v dalších dnech',`<button class="text-link" data-view="training">Celý plán →</button>`)}<div class="schedule-list">${nextTraining ? `<div class="schedule-row"><div class="date-chip"><strong>${dateParts(nextTraining.date).day}</strong><small>${dateParts(nextTraining.date).month}</small></div><div class="schedule-info"><strong>${esc(nextTraining.title)}</strong><small>${esc(nextTraining.time)} · ${esc(nextTraining.duration)} min · ${esc(nextTraining.location)}</small></div><span class="schedule-type">TRÉNINK</span></div>` : ''}${getUpcomingMatches().slice(0,2).map(m => `<div class="schedule-row"><div class="date-chip"><strong>${dateParts(m.date).day}</strong><small>${dateParts(m.date).month}</small></div><div class="schedule-info"><strong>${esc(state.teamName)} — ${esc(m.opponent)}</strong><small>${esc(m.time)} · ${esc(m.venue)}</small></div><span class="schedule-type">ZÁPAS</span></div>`).join('')}${!nextTraining && !getUpcomingMatches().length ? `<div class="empty-state"><strong>Program je zatím volný</strong><p>Přidej trénink nebo zápas.</p></div>` : ''}</div></div>`;
  const results = getPlayedMatches().slice(0,3);
  const resultHtml = `<div class="panel">${panelHead('Poslední výsledky','Přehled odehraných utkání',`<button class="text-link" data-view="matches">Všechny zápasy →</button>`)}<div class="result-list">${results.length ? results.map(m => `<div class="result-row"><span class="result-badge ${m.our > m.their ? 'win' : 'loss'}">${m.our > m.their ? 'V' : 'P'}</span><div class="result-info"><strong>${esc(m.opponent)}</strong><small>${esc(fmtDate(m.date,{day:'numeric',month:'short',year:'numeric'}))}</small></div><span class="result-score">${formatMatchResult(m)}</span></div>`).join('') : `<div class="empty-state"><strong>Zatím bez výsledků</strong><p>Odehrané zápasy se zobrazí tady.</p></div>`}</div></div>`;
  const roster = `<div class="panel">${panelHead('Soupiska týmu','Dostupnost pro nejbližší program',`<button class="text-link" data-view="team">Otevřít soupisku →</button>`)}<div class="mini-roster"><div class="avatar-stack">${state.players.slice(0,6).map(p=>`<span class="player-avatar" title="${esc(p.name)}">${esc(initials(p.name))}</span>`).join('')}</div><div class="availability"><span><strong>${active}</strong> / ${state.players.length} k dispozici</span></div></div><div class="progress-track"><div class="progress-fill" style="width:${state.players.length ? (active/state.players.length*100) : 0}%"></div></div></div>`;
  return `${pageHead('TÝMOVÝ PŘEHLED',`Dobrý den, trenére.`,`Tady je aktuální přehled týmu ${state.teamName}.`,actions)}
    <div class="grid kpi-grid">
      <div class="kpi-card"><div class="kpi-top"><span>Hráči v týmu</span><span class="kpi-icon">♙</span></div><div class="kpi-value">${state.players.length.toString().padStart(2,'0')}</div><div class="kpi-foot"><strong>${active} aktivních</strong> · ${state.players.length-active} mimo sestavu</div></div>
      <div class="kpi-card"><div class="kpi-top"><span>Odehrané zápasy</span><span class="kpi-icon">▤</span></div><div class="kpi-value">${matchesPlayed.toString().padStart(2,'0')}</div><div class="kpi-foot"><strong>${getWins()} výhry</strong> · ${getLosses()} prohry</div></div>
      <div class="kpi-card"><div class="kpi-top"><span>Tréninky tento týden</span><span class="kpi-icon">◷</span></div><div class="kpi-value">${String(thisWeek).padStart(2,'0')}</div><div class="kpi-foot">Naplánované týmové jednotky</div></div>
      <div class="kpi-card"><div class="kpi-top"><span>Úspěšnost výher</span><span class="kpi-icon">⌁</span></div><div class="kpi-value">${matchesPlayed ? Math.round(getWins()/matchesPlayed*100) : 0}<span style="font-size:15px">%</span></div><div class="kpi-foot">Z odehraných utkání</div></div>
    </div>
    <div class="grid overview-grid"><div class="grid">${nextHtml}${schedule}</div><div class="grid">${results}${roster}</div></div>`;
}

function renderTeam() {
  const filtered = state.players.filter(p => (p.name.toLowerCase().includes(teamSearch.toLowerCase()) || String(p.number).includes(teamSearch)) && (roleFilter === 'all' || p.role === roleFilter));
  const actions = `<button class="btn" data-action="team-settings">⚙ Nastavení týmu</button><button class="btn btn-primary" data-action="open-modal" data-modal="player">＋ Přidat hráče</button>`;
  return `${pageHead('SQUAD MANAGEMENT','Tým a hráči','Spravuj soupisku, role a dostupnost hráčů.',actions)}
    <div class="toolbar"><div class="search-wrap"><span>⌕</span><input class="search-input" id="team-search" placeholder="Hledat hráče nebo číslo dresu…" value="${esc(teamSearch)}"></div><select class="filter-select" id="role-filter"><option value="all" ${roleFilter==='all'?'selected':''}>Všechny pozice</option>${positionKeys.map(role=>`<option value="${role}" ${roleFilter===role?'selected':''}>${roleLabel(role)}</option>`).join('')}</select><span class="panel-subtitle">${filtered.length} z ${state.players.length} hráčů</span></div>
    <div class="grid player-grid">${filtered.length ? filtered.map(p=>`<article class="player-card"><div class="player-card-top"><div class="player-identity"><div class="jersey">${p.number}</div><div><div class="player-name">${esc(p.name)}</div><div class="player-role">${roleLabel(p.role)}</div></div></div><span class="player-number">#${String(p.number).padStart(2,'0')}</span></div><span class="player-status ${p.status==='rest'?'rest':''}">${p.status==='rest'?'Mimo sestavu':'K dispozici'}</span><div class="player-metrics"><div><strong>${p.attack}%</strong><small>Útok</small></div><div><strong>${p.receive}%</strong><small>Příjem</small></div><div><strong>${p.serve}%</strong><small>Servis</small></div></div><div class="player-actions"><button class="subtle-action" data-action="toggle-player-status" data-id="${esc(p.id)}">${p.status==='rest'?'Vrátit do sestavy':'Označit mimo sestavu'}</button><button class="subtle-action" data-action="edit-player" data-id="${esc(p.id)}">Upravit ↗</button><button class="subtle-action" data-action="delete-player" data-id="${esc(p.id)}">Smazat</button></div></article>`).join('') : `<div class="panel empty-state" style="grid-column:1/-1"><strong>Nenalezen žádný hráč</strong><p>Zkus změnit filtr nebo přidej nového hráče.</p></div>`}</div>`;
}

const defaultCourtPositions = [
  {x:86,y:79},{x:61,y:65},{x:86,y:65},{x:61,y:80},{x:73,y:88},{x:73,y:65}
];
function ensureTactics() {
  if (!state.tactics) state.tactics = {};
  const six = state.players.slice(0,6);
  if (!state.tactics.positions) state.tactics.positions = {};
  six.forEach((p,i) => { if (!state.tactics.positions[p.id]) state.tactics.positions[p.id] = {...defaultCourtPositions[i]}; });
  if (!state.tactics.selectedPlayerId || !currentPlayer(state.tactics.selectedPlayerId)) state.tactics.selectedPlayerId = six[0]?.id || null;
}
function renderTactics() {
  ensureTactics();
  const six = state.players.slice(0,6);
  const selected = currentPlayer(state.tactics.selectedPlayerId);
  const positions = state.tactics.positions || {};
  const note = state.tactics.note || '';
  const positionLabels = ['1 · Zadní pravá','2 · Přední pravá','3 · Přední střed','4 · Přední levá','5 · Zadní levá','6 · Zadní střed'];
  return `${pageHead('TACTICAL BOARD','Taktická tabule','Rozestavení, rotace a herní situace. Přesuň hráče přímo na hřišti.',`<button class="btn" data-action="reset-court">↺ Obnovit pozice</button><button class="btn btn-primary" data-action="save-tactic">Uložit rozestavení</button>`)}
    <div class="tactics-layout"><div class="panel board-panel"><div class="board-toolbar"><div class="left"><span class="eyebrow" style="margin:0">HLAVNÍ TABULE</span><select class="board-select" id="tactic-preset"><option ${state.tactics.preset==='Příjem podání'?'selected':''}>Příjem podání</option><option ${state.tactics.preset==='Obrana v poli'?'selected':''}>Obrana v poli</option><option ${state.tactics.preset==='Servis'?'selected':''}>Servis</option><option ${state.tactics.preset==='Volné rozestavení'?'selected':''}>Volné rozestavení</option></select></div><div class="right"><button class="btn btn-small" data-action="rotate-court" data-dir="left">↶ Rotace</button><button class="btn btn-small" data-action="rotate-court" data-dir="right">Rotace ↷</button></div></div>
      <div class="court-wrap"><div class="court" id="court" aria-label="Volejbalové hřiště – tažením přesuň hráče"><div class="court-half left"></div><div class="court-half right"></div><div class="attack-line left"></div><div class="attack-line right"></div><div class="court-net"></div><span class="court-label left-label">SOUPER</span><span class="court-label right-label">TVŮJ TÝM</span><span class="court-mid-hint">SÍŤ</span>${six.map((p,i)=>{const pos=positions[p.id]||defaultCourtPositions[i];return `<button class="court-player ${p.id===state.tactics.selectedPlayerId?'selected':''}" data-player-id="${esc(p.id)}" style="left:${pos.x}%;top:${pos.y}%" aria-label="${esc(p.name)}, číslo ${p.number}"><strong>${p.number}</strong><small>${esc(p.name.split(' ')[0])}</small></button>`;}).join('')}</div><div class="court-hint"><span>✣</span> Vyber hráče a táhni ho na nové místo. Na telefonu můžeš použít prst.</div></div>
      <div class="rotation-strip">${six.map((p,i)=>`<div class="rotation-slot"><strong>${i+1}. ZÓNA</strong><small>${esc(p.name.split(' ')[0])} · #${p.number}</small></div>`).join('')}</div>
    </div><aside class="side-panel"><div class="panel">${panelHead('Vybraný hráč','Vyber hráče v sestavě nebo na hřišti')}${selected?`<div class="selected-player"><div class="jersey">${selected.number}</div><div><strong>${esc(selected.name)}</strong><small>${roleLabel(selected.role)} · #${selected.number}</small></div></div>`:`<div class="empty-state">Nejprve přidej hráče do týmu.</div>`}<div class="player-picker">${six.map(p=>`<button class="picker-row ${p.id===state.tactics.selectedPlayerId?'selected':''}" data-action="select-court-player" data-id="${esc(p.id)}"><span class="picker-num">${p.number}</span><span>${esc(p.name)}</span><small>${roleLabel(p.role)}</small></button>`).join('')}</div></div>
      <div class="panel">${panelHead('Taktické presety','Rychlé výchozí rozestavení')}<div class="preset-list"><button class="preset-btn ${state.tactics.preset==='Příjem podání'?'active':''}" data-action="apply-preset" data-preset="Příjem podání">01 · Příjem podání</button><button class="preset-btn ${state.tactics.preset==='Obrana v poli'?'active':''}" data-action="apply-preset" data-preset="Obrana v poli">02 · Obrana v poli</button><button class="preset-btn ${state.tactics.preset==='Servis'?'active':''}" data-action="apply-preset" data-preset="Servis">03 · Servis</button></div></div>
      <div class="panel">${panelHead('Poznámka k situaci','Instrukce pro tým')}<textarea id="tactic-note" class="note-area" placeholder="Např. blok na zónu 4, libero přebírá krátký míč…">${esc(note)}</textarea><div class="board-actions"><button class="btn btn-primary btn-small" data-action="save-tactic">Uložit tabuli</button><button class="btn btn-small" data-action="clear-tactic-note">Vymazat</button></div></div></aside></div>`;
}
function bindCourtInteractions() {
  const court = $('#court');
  if (!court) return;
  court.querySelectorAll('.court-player').forEach(token => {
    token.addEventListener('pointerdown', event => {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault();
      const id = token.dataset.playerId;
      state.tactics.selectedPlayerId = id;
      selectedCourtPointer = {id, token, pointerId:event.pointerId};
      token.classList.add('dragging');
      token.setPointerCapture?.(event.pointerId);
      $$('.court-player', court).forEach(item => item.classList.toggle('selected', item.dataset.playerId === id));
    });
    token.addEventListener('pointermove', event => {
      if (!selectedCourtPointer || selectedCourtPointer.id !== token.dataset.playerId || selectedCourtPointer.pointerId !== event.pointerId) return;
      moveCourtToken(event, token, court);
    });
    const finish = event => {
      if (!selectedCourtPointer || selectedCourtPointer.id !== token.dataset.playerId) return;
      moveCourtToken(event, token, court);
      token.classList.remove('dragging');
      selectedCourtPointer = null;
      saveData();
    };
    token.addEventListener('pointerup', finish);
    token.addEventListener('pointercancel', finish);
  });
  court.addEventListener('click', event => {
    if (event.target.closest('.court-player')) return;
    const rect = court.getBoundingClientRect();
    const x = Math.max(4, Math.min(96, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(7, Math.min(94, ((event.clientY - rect.top) / rect.height) * 100));
    const player = currentPlayer(state.tactics.selectedPlayerId);
    if (!player) return;
    state.tactics.positions[player.id] = {x,y};
    saveData(); render();
  });
}
function moveCourtToken(event, token, court) {
  const rect = court.getBoundingClientRect();
  const x = Math.max(4, Math.min(96, ((event.clientX - rect.left) / rect.width) * 100));
  const y = Math.max(7, Math.min(94, ((event.clientY - rect.top) / rect.height) * 100));
  token.style.left = `${x}%`; token.style.top = `${y}%`;
  state.tactics.positions[selectedCourtPointer.id] = {x,y};
}
function rotateCourt(direction) {
  ensureTactics();
  const ids = state.players.slice(0,6).map(p=>p.id);
  if (ids.length < 2) return toast('Pro rotaci potřebuješ alespoň dva hráče.', 'error');
  const previous = ids.map(id=>({...state.tactics.positions[id]}));
  ids.forEach((id,index)=>{
    const source = direction === 'left' ? (index+1)%ids.length : (index+ids.length-1)%ids.length;
    state.tactics.positions[id] = previous[source] || defaultCourtPositions[index];
  });
  saveData(); render(); toast('Rotace byla upravena.');
}
function applyPreset(name) {
  ensureTactics();
  const base = [...defaultCourtPositions];
  const presets = {
    'Příjem podání': [{x:87,y:79},{x:60,y:64},{x:86,y:65},{x:60,y:81},{x:73,y:89},{x:73,y:65}],
    'Obrana v poli': [{x:88,y:84},{x:62,y:69},{x:85,y:66},{x:61,y:83},{x:72,y:91},{x:75,y:65}],
    'Servis': [{x:94,y:50},{x:61,y:65},{x:85,y:65},{x:62,y:82},{x:73,y:87},{x:73,y:65}],
    'Volné rozestavení': base
  };
  state.players.slice(0,6).forEach((p,i)=>state.tactics.positions[p.id] = {...(presets[name] || base)[i]});
  state.tactics.preset = name; saveData(); render(); toast(`Načten preset: ${name}.`);
}

function renderMatches() {
  const upcoming = getUpcomingMatches();
  const played = getPlayedMatches();
  const selected = state.matches.find(m=>m.id===selectedMatchId) || upcoming[0] || played[0];
  const action = `<button class="btn btn-primary" data-action="open-modal" data-modal="match">＋ Přidat zápas</button>`;
  const selectedPanel = selected ? `<div class="panel live-score-panel"><div class="live-team"><div class="team-badge">${esc(initials(state.teamName))}</div><strong>${esc(state.teamName)}</strong></div><div class="score-center"><div class="score-number">${selected.our} : ${selected.their}</div><small>${selected.status==='played'?'KONEČNÝ VÝSLEDEK':selected.status==='live'?'PROBÍHÁ ZÁPAS':'PŘIPRAVENÝ ZÁPAS'} · ${esc(fmtDate(selected.date,{day:'numeric',month:'short'}))}</small>${selected.status!=='played'?'<small style="display:block;margin-top:8px;color:#8fa2ad">Čítač vyhraných setů · + / − mění počet setů</small>':''}${selected.status!=='played'?`<div class="score-controls"><button data-action="score" data-side="our" data-delta="-1" data-id="${esc(selected.id)}" aria-label="Odečíst náš bod">−</button><button class="plus" data-action="score" data-side="our" data-delta="1" data-id="${esc(selected.id)}" aria-label="Přidat náš bod">+</button><button data-action="score" data-side="their" data-delta="-1" data-id="${esc(selected.id)}" aria-label="Odečíst soupeři bod">−</button><button class="plus" data-action="score" data-side="their" data-delta="1" data-id="${esc(selected.id)}" aria-label="Přidat soupeři bod">+</button></div>`:''}</div><div class="live-team"><div class="team-badge opponent-badge">${esc(initials(selected.opponent))}</div><strong>${esc(selected.opponent)}</strong></div></div>` : `<div class="panel empty-state"><strong>Nemáš žádné zápasy</strong><p>Přidej první utkání a začni vést výsledky.</p><button class="btn btn-primary" data-action="open-modal" data-modal="match">＋ Přidat zápas</button></div>`;
  const list = [...upcoming,...played].sort((a,b)=>a.date.localeCompare(b.date));
  return `${pageHead('MATCH CENTER','Zápasy','Plán utkání, výsledky a jednoduchý zápasový čítač.',action)}
    ${selectedPanel}<div style="height:18px"></div><div class="panel">${panelHead('Přehled utkání',`${upcoming.length} nadcházející · ${played.length} odehrané`)}<div class="match-list">${list.length?list.map(m=>`<div class="match-card"><div class="match-date"><strong>${dateParts(m.date).day}. ${dateParts(m.date).month}</strong><small>${esc(m.time)}</small></div><div class="match-main"><div class="match-teams"><span class="match-team">${esc(state.teamName)}</span><span class="match-divider">VS</span><span class="match-team">${esc(m.opponent)}</span></div><div class="match-detail">${m.home?'Domácí utkání':'Venkovní utkání'} · ${esc(m.venue)} · <span class="status-tag ${m.status==='upcoming'?'upcoming':''}">${m.status==='played'?'ODEHRÁNO':'NAPLÁNOVÁNO'}</span></div></div><div class="match-result"><strong>${m.status==='played'?formatMatchResult(m):'— : —'}</strong><small>${m.status==='played'?(m.our>m.their?'VÝHRA':m.our===m.their?'REMÍZA':'PROHRA'):'ČEKÁ NA TEBE'}</small><button class="btn btn-small" data-action="open-match" data-id="${esc(m.id)}">${selectedMatchId===m.id?'Vybráno':'Zobrazit'}</button><div style="margin-top:4px"><button class="subtle-action" data-action="edit-match" data-id="${esc(m.id)}">Upravit</button><button class="subtle-action" data-action="delete-match" data-id="${esc(m.id)}">Smazat</button></div></div></div>`).join(''):`<div class="empty-state"><strong>Program je prázdný</strong><p>Naplánuj první utkání.</p></div>`}</div></div>`;
}

function renderTraining() {
  const list = [...state.trainings].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return `${pageHead('TRAINING PLANNER','Tréninky','Plánuj týmové jednotky a udržuj jejich zaměření i poznámky na jednom místě.',`<button class="btn btn-primary" data-action="open-modal" data-modal="training">＋ Naplánovat trénink</button>`)}
    <div class="grid training-grid">${list.length?list.map(t=>`<article class="training-card"><div class="training-date">${esc(fmtDate(t.date,{weekday:'long',day:'numeric',month:'long'}).toUpperCase())} · ${esc(t.time)}</div><h3>${esc(t.title)}</h3><p>${esc(t.notes || 'Bez doplňujících poznámek.')}</p><div class="training-meta"><span><i class="training-dot"></i>${esc(t.focus)}</span><span>◷ ${esc(t.duration)} min</span></div><div class="training-meta" style="margin-top:0;padding-top:9px"><span>⌖ ${esc(t.location)}</span><span style="margin-left:auto"><button class="subtle-action" data-action="edit-training" data-id="${esc(t.id)}">Upravit ↗</button><button class="subtle-action" data-action="delete-training" data-id="${esc(t.id)}">Smazat</button></span></div></article>`).join(''):`<div class="panel empty-state" style="grid-column:1/-1"><strong>Kalendář tréninků je prázdný</strong><p>Přidej první jednotku a začni plánovat.</p><button class="btn btn-primary" data-action="open-modal" data-modal="training">＋ Naplánovat trénink</button></div>`}</div>`;
}

function renderAnalytics() {
  const metrics = [
    {label:'Úspěšnost útoku',key:'attack',value:avg('attack'),color:'primary'},
    {label:'Kvalita příjmu',key:'receive',value:avg('receive')},
    {label:'Úspěšnost servisu',key:'serve',value:avg('serve')},
    {label:'Bloky na hráče',key:'blocks',value:avg('blocks')}
  ];
  const sorted = [...state.players].sort((a,b)=>b.attack-a.attack).slice(0,6);
  const chart = `<div class="bar-chart">${sorted.map(p=>`<div class="bar-col"><span class="bar-value">${p.attack}%</span><div class="bar ${p.id===sorted[0]?.id?'primary':''}" style="height:${Math.max(4,p.attack)}%"></div><span class="bar-label">${esc(p.name.split(' ')[0])}</span></div>`).join('')}</div><div class="chart-legend"><span><i class="legend-dot"></i>Úspěšnost útoku podle hráče</span></div>`;
  const best = sorted[0];
  return `${pageHead('PERFORMANCE DATA','Analýza výkonu','Základní týmové ukazatele vycházející z hodnot v hráčské soupisce.',`<button class="btn" data-action="export">⇩ Exportovat data</button>`)}
    <div class="grid kpi-grid"><div class="kpi-card"><div class="kpi-top"><span>Úspěšnost útoku</span><span class="kpi-icon">↗</span></div><div class="kpi-value">${avg('attack')}%</div><div class="kpi-foot">Průměr z evidovaných hráčů</div></div><div class="kpi-card"><div class="kpi-top"><span>Kvalita příjmu</span><span class="kpi-icon">⌁</span></div><div class="kpi-value">${avg('receive')}%</div><div class="kpi-foot">Průměr z evidovaných hráčů</div></div><div class="kpi-card"><div class="kpi-top"><span>Servis</span><span class="kpi-icon">↗</span></div><div class="kpi-value">${avg('serve')}%</div><div class="kpi-foot">Průměr z evidovaných hráčů</div></div><div class="kpi-card"><div class="kpi-top"><span>Bilance zápasů</span><span class="kpi-icon">▤</span></div><div class="kpi-value">${getWins()}–${getLosses()}</div><div class="kpi-foot">Výhry a prohry</div></div></div>
    <div class="grid analytics-grid"><div class="panel">${panelHead('Útočný výkon hráčů','Porovnání evidované úspěšnosti útoku')}${sorted.length?chart:`<div class="empty-state">Nejsou k dispozici žádná data.</div>`}</div><div class="panel">${panelHead('Týmové ukazatele','Průměr hodnot hráčů')}<div class="metric-list">${metrics.map(m=>`<div class="metric-row"><strong>${m.label}</strong><b>${m.value}${m.key==='blocks'?'':'%'}</b><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,m.value)}%;background:${m.key==='blocks'?'#9eb4c2':''}"></div></div></div>`).join('')}</div>${best?`<div class="insight"><span class="insight-icon">✦</span><div><strong>Nejvyšší útočná hodnota</strong><p>${esc(best.name)} má v soupisce zaznamenáno ${best.attack}% úspěšnosti útoku. Hodnoty můžeš upravit v kartě hráče.</p></div></div>`:''}</div></div>
    <p class="panel-subtitle" style="margin-top:14px">Poznámka: Statistiky jsou ručně evidované orientační hodnoty. Nejde o automaticky měřená data ze zápasů.</p>`;
}
function avg(key) { const players=state.players; return players.length?Math.round(players.reduce((sum,p)=>sum+(Number(p[key])||0),0)/players.length):0; }

function openModal(type, data = null) {
  const root = $('#modal-root');
  const editing = Boolean(data);
  let title = '', subtitle = '', content = '';
  if (type === 'player') {
    title = editing ? 'Upravit hráče' : 'Přidat hráče'; subtitle = 'Informace do týmové soupisky.';
    content = `<form id="player-form" class="modal-body"><input type="hidden" name="id" value="${esc(data?.id || '')}"><div class="form-grid"><div class="field full"><label for="player-name">Jméno a příjmení</label><input id="player-name" name="name" required maxlength="60" value="${esc(data?.name || '')}" placeholder="Např. Jan Novák"></div><div class="field"><label for="player-number">Číslo dresu</label><input id="player-number" name="number" type="number" min="0" max="99" required value="${esc(data?.number ?? '')}" placeholder="12"></div><div class="field"><label for="player-role">Pozice</label><select id="player-role" name="role">${positionKeys.map(r=>`<option value="${r}" ${data?.role===r?'selected':''}>${roleLabel(r)}</option>`).join('')}</select></div><div class="field"><label for="player-status">Dostupnost</label><select id="player-status" name="status"><option value="active" ${data?.status!=='rest'?'selected':''}>K dispozici</option><option value="rest" ${data?.status==='rest'?'selected':''}>Mimo sestavu</option></select></div><div class="field"><label for="player-attack">Útok (%)</label><input id="player-attack" name="attack" type="number" min="0" max="100" value="${esc(data?.attack ?? 0)}"></div><div class="field"><label for="player-receive">Příjem (%)</label><input id="player-receive" name="receive" type="number" min="0" max="100" value="${esc(data?.receive ?? 0)}"></div><div class="field"><label for="player-serve">Servis (%)</label><input id="player-serve" name="serve" type="number" min="0" max="100" value="${esc(data?.serve ?? 0)}"></div><div class="field"><label for="player-blocks">Bloky</label><input id="player-blocks" name="blocks" type="number" min="0" max="999" value="${esc(data?.blocks ?? 0)}"></div></div><div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Zrušit</button><button class="btn btn-primary" type="submit">${editing?'Uložit změny':'Přidat hráče'}</button></div></form>`;
  } else if (type === 'match') {
    title = editing ? 'Upravit zápas' : 'Naplánovat zápas'; subtitle = 'Přidej utkání do týmového kalendáře.';
    content = `<form id="match-form" class="modal-body"><input type="hidden" name="id" value="${esc(data?.id || '')}"><div class="form-grid"><div class="field full"><label for="match-opponent">Soupeř</label><input id="match-opponent" name="opponent" required maxlength="70" value="${esc(data?.opponent || '')}" placeholder="Název soupeře"></div><div class="field"><label for="match-date">Datum</label><input id="match-date" name="date" type="date" required value="${esc(data?.date || todayISO())}"></div><div class="field"><label for="match-time">Čas</label><input id="match-time" name="time" type="time" required value="${esc(data?.time || '18:00')}"></div><div class="field"><label for="match-venue">Hala / místo</label><input id="match-venue" name="venue" value="${esc(data?.venue || 'Hala Orion')}" maxlength="70"></div><div class="field"><label for="match-home">Typ utkání</label><select id="match-home" name="home"><option value="true" ${data?.home!==false?'selected':''}>Domácí</option><option value="false" ${data?.home===false?'selected':''}>Venkovní</option></select></div><div class="field"><label for="match-status">Stav</label><select id="match-status" name="status"><option value="upcoming" ${data?.status!=='played'?'selected':''}>Naplánováno</option><option value="played" ${data?.status==='played'?'selected':''}>Odehráno</option></select></div><div class="field"><label for="match-our">Sety – náš tým</label><input id="match-our" name="our" type="number" min="0" max="5" value="${esc(data?.our ?? 0)}"></div><div class="field"><label for="match-their">Sety – soupeř</label><input id="match-their" name="their" type="number" min="0" max="5" value="${esc(data?.their ?? 0)}"></div><div class="field full"><label for="match-sets">Výsledky setů (volitelné)</label><input id="match-sets" name="sets" maxlength="100" value="${esc(data?.sets || '')}" placeholder="25:20, 23:25, 25:18"></div></div><div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Zrušit</button><button class="btn btn-primary" type="submit">${editing?'Uložit zápas':'Přidat zápas'}</button></div></form>`;
  } else if (type === 'training') {
    title = editing ? 'Upravit trénink' : 'Naplánovat trénink'; subtitle = 'Vytvoř jednotku do týmového programu.';
    content = `<form id="training-form" class="modal-body"><input type="hidden" name="id" value="${esc(data?.id || '')}"><div class="form-grid"><div class="field full"><label for="training-title">Název tréninku</label><input id="training-title" name="title" required maxlength="70" value="${esc(data?.title || '')}" placeholder="Např. Příjem a první kontakt"></div><div class="field"><label for="training-date">Datum</label><input id="training-date" name="date" type="date" required value="${esc(data?.date || todayISO())}"></div><div class="field"><label for="training-time">Čas</label><input id="training-time" name="time" type="time" required value="${esc(data?.time || '18:00')}"></div><div class="field"><label for="training-duration">Délka (min)</label><input id="training-duration" name="duration" type="number" min="15" max="300" step="5" value="${esc(data?.duration ?? 90)}"></div><div class="field"><label for="training-focus">Zaměření</label><select id="training-focus" name="focus">${['Technika','Taktika','Útok','Obrana','Kondice','Regenerace'].map(v=>`<option ${data?.focus===v?'selected':''}>${v}</option>`).join('')}</select></div><div class="field full"><label for="training-location">Místo</label><input id="training-location" name="location" maxlength="70" value="${esc(data?.location || 'Hala Orion')}"></div><div class="field full"><label for="training-notes">Poznámky a cíle</label><textarea id="training-notes" name="notes" maxlength="500" placeholder="Co chcete během jednotky procvičit?">${esc(data?.notes || '')}</textarea></div></div><div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Zrušit</button><button class="btn btn-primary" type="submit">${editing?'Uložit trénink':'Naplánovat'}</button></div></form>`;
  } else if (type === 'team') {
    title = 'Nastavení týmu'; subtitle = 'Uprav název klubu a sezónu.';
    content = `<form id="team-form" class="modal-body"><div class="form-grid"><div class="field full"><label for="team-name">Název týmu</label><input id="team-name" name="teamName" required maxlength="70" value="${esc(state.teamName)}"></div><div class="field full"><label for="team-season">Sezóna</label><input id="team-season" name="season" maxlength="20" value="${esc(state.season)}" placeholder="2026/27"></div></div><div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Zrušit</button><button type="submit" class="btn btn-primary">Uložit nastavení</button></div></form>`;
  }
  root.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-head"><div><h2 id="modal-title">${title}</h2><p>${subtitle}</p></div><button class="modal-close" data-action="close-modal" aria-label="Zavřít">×</button></div>${content}</section></div>`;
  const focus = $('input:not([type=hidden])', root);
  setTimeout(()=>focus?.focus(),50);
}
function closeModal() { $('#modal-root').innerHTML = ''; }
function formObject(form) { return Object.fromEntries(new FormData(form).entries()); }
function handleFormSubmit(event) {
  const form = event.target;
  event.preventDefault();
  const data = formObject(form);
  if (form.id === 'player-form') {
    const player = {id:data.id || uid(),number:Number(data.number),name:data.name.trim(),role:data.role,status:data.status,attack:clamp(data.attack,0,100),receive:clamp(data.receive,0,100),serve:clamp(data.serve,0,100),blocks:clamp(data.blocks,0,999)};
    if (!player.name) return toast('Vyplň jméno hráče.', 'error');
    const duplicateNumber = state.players.find(p => p.number === player.number && p.id !== player.id);
    if (duplicateNumber) return toast(`Číslo dresu ${player.number} už má ${duplicateNumber.name}.`, 'error');
    const existing = state.players.findIndex(p=>p.id===player.id);
    if (existing >= 0) state.players[existing] = player; else state.players.push(player);
    saveData(); closeModal(); render(); toast(existing>=0?'Hráč byl upraven.':'Hráč byl přidán do soupisky.');
  } else if (form.id === 'match-form') {
    const match = {id:data.id||uid(),date:data.date,time:data.time,opponent:data.opponent.trim(),venue:data.venue.trim()||'Neuvedeno',home:data.home==='true',status:data.status,our:clamp(data.our,0,5),their:clamp(data.their,0,5),sets:data.sets.trim()};
    if (!match.opponent) return toast('Vyplň soupeře.', 'error');
    const index=state.matches.findIndex(m=>m.id===match.id); if(index>=0)state.matches[index]=match;else state.matches.push(match);
    selectedMatchId=match.id; saveData(); closeModal(); render(); toast(index>=0?'Zápas byl upraven.':'Zápas byl přidán do kalendáře.');
  } else if (form.id === 'training-form') {
    const training={id:data.id||uid(),date:data.date,time:data.time,duration:clamp(data.duration,15,300),title:data.title.trim(),focus:data.focus,location:data.location.trim()||'Neuvedeno',notes:data.notes.trim()};
    if(!training.title)return toast('Vyplň název tréninku.','error');
    const index=state.trainings.findIndex(t=>t.id===training.id);if(index>=0)state.trainings[index]=training;else state.trainings.push(training);
    saveData();closeModal();render();toast(index>=0?'Trénink byl upraven.':'Trénink byl naplánován.');
  } else if (form.id === 'team-form') {
    state.teamName=data.teamName.trim();state.season=data.season.trim()||'—';saveData();closeModal();render();toast('Nastavení týmu bylo uloženo.');
  }
}
function clamp(value,min,max) { const n=Number(value); return Number.isFinite(n)?Math.min(max,Math.max(min,n)):min; }

function exportData() {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  const backup = {...stored, ...state};
  for (const key of ['drills', 'scouting', 'attendance']) if (stored[key] !== undefined) backup[key] = stored[key];
  const blob = new Blob([JSON.stringify({...backup,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`sideout-zaloha-${todayISO()}.json`;document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);toast('Záloha dat byla připravena.');
}
function importData(file) {
  if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{try{const data=JSON.parse(reader.result);if(!data||!Array.isArray(data.players)||!Array.isArray(data.matches)||!Array.isArray(data.trainings))throw new Error('Neplatný formát');state={...seedData(),...data,tactics:{...seedData().tactics,...(data.tactics||{})}};saveData();render();toast('Data byla úspěšně obnovena ze zálohy.');}catch(error){toast('Soubor není platná záloha SIDEOUT.', 'error');}};
  reader.onerror=()=>toast('Soubor se nepodařilo načíst.', 'error');reader.readAsText(file);
}
function openMatch(id) { selectedMatchId=id;currentView='matches';render(); }
function setScore(id,side,delta) {
  const match=state.matches.find(m=>m.id===id);if(!match)return;
  match[side]=Math.max(0,Math.min(99,Number(match[side]||0)+delta));
  if(match.status==='upcoming')match.status='live';
  if(match.our>=3||match.their>=3){match.status='played';if(!match.sets)match.sets='Výsledek zapsán v průběžném čítači';toast('Zápas byl označen jako odehraný.');}
  saveData();render();
}
function deleteTraining(id) { const item=state.trainings.find(t=>t.id===id);if(!item)return;if(!confirm(`Opravdu smazat trénink „${item.title}“?`))return;state.trainings=state.trainings.filter(t=>t.id!==id);saveData();render();toast('Trénink byl smazán.'); }

// Central event handling keeps the UI light and all controls functional.
document.addEventListener('click', event => {
  const nav = event.target.closest('[data-view]');
  if (nav) { currentView=nav.dataset.view;render();return; }
  const actionNode=event.target.closest('[data-action]');
  if(!actionNode)return;
  const {action,id}=actionNode.dataset;
  switch(action){
    case 'open-modal': openModal(actionNode.dataset.modal); break;
    case 'close-modal': closeModal(); break;
    case 'backdrop-close': if(event.target===actionNode)closeModal(); break;
    case 'edit-player': {const player=currentPlayer(id);if(player)openModal('player',player);break;}
    case 'delete-player': {const player=currentPlayer(id);if(!player)return;if(!confirm(`Opravdu odebrat hráče ${player.name} ze soupisky?`))return;state.players=state.players.filter(p=>p.id!==id);if(state.tactics?.positions)delete state.tactics.positions[id];if(state.tactics?.selectedPlayerId===id)state.tactics.selectedPlayerId=state.players[0]?.id||null;saveData();render();toast('Hráč byl odebrán ze soupisky.');break;}
    case 'edit-match': {const match=state.matches.find(m=>m.id===id);if(match)openModal('match',match);break;}
    case 'delete-match': {const match=state.matches.find(m=>m.id===id);if(!match)return;if(!confirm(`Opravdu smazat zápas proti ${match.opponent}?`))return;state.matches=state.matches.filter(m=>m.id!==id);if(selectedMatchId===id)selectedMatchId=getUpcomingMatches()[0]?.id||getPlayedMatches()[0]?.id||null;saveData();render();toast('Zápas byl smazán.');break;}
    case 'toggle-player-status': {const player=currentPlayer(id);if(!player)return;player.status=player.status==='rest'?'active':'rest';saveData();render();toast(player.status==='active'?'Hráč je zpět v sestavě.':'Hráč byl označen jako nedostupný.');break;}
    case 'team-settings': openModal('team');break;
    case 'open-match': openMatch(id);break;
    case 'score': setScore(id,actionNode.dataset.side,Number(actionNode.dataset.delta));break;
    case 'edit-training': {const training=state.trainings.find(t=>t.id===id);if(training)openModal('training',training);break;}
    case 'delete-training': deleteTraining(id);break;
    case 'export': exportData();break;
    case 'import': $('#import-file').click();break;
    case 'reset-court': applyPreset('Příjem podání');break;
    case 'rotate-court': rotateCourt(actionNode.dataset.dir);break;
    case 'select-court-player': state.tactics.selectedPlayerId=id;saveData();render();break;
    case 'apply-preset': applyPreset(actionNode.dataset.preset);break;
    case 'save-tactic': {const note=$('#tactic-note');if(note)state.tactics.note=note.value;saveData();toast('Taktické rozestavení bylo uloženo.');break;}
    case 'clear-tactic-note': state.tactics.note='';saveData();render();toast('Poznámka byla vymazána.');break;
    case 'toggle-menu': $('#sidebar').classList.toggle('open');break;
  }
});
document.addEventListener('submit',handleFormSubmit);
document.addEventListener('input',event=>{
  if(event.target.id==='team-search'){teamSearch=event.target.value;const cursor=event.target.selectionStart;renderTeamOnly();const input=$('#team-search');input?.focus();input?.setSelectionRange(cursor,cursor);}
});
document.addEventListener('change',event=>{
  if(event.target.id==='role-filter'){roleFilter=event.target.value;render();}
  if(event.target.id==='tactic-preset')applyPreset(event.target.value);
});
function renderTeamOnly(){const view=$('#view');const oldScroll=window.scrollY;view.innerHTML=renderTeam();window.scrollTo(0,oldScroll);}
$('#import-file').addEventListener('change',event=>{importData(event.target.files?.[0]);event.target.value='';});

// Data import is available from the export icon's context as well as a keyboard shortcut.
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeModal();
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='e'){event.preventDefault();exportData();}
  if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='i'){event.preventDefault();$('#import-file').click();}
});

// Make the export control's long-press/context menu useful for restoring a backup.
document.querySelector('.topbar .icon-button[data-action="export"]')?.addEventListener('contextmenu',event=>{event.preventDefault();$('#import-file').click();});

$('#sidebar-team-name').textContent=state.teamName;
const initialSeason = $('.season-pill'); if (initialSeason) initialSeason.innerHTML = `<span class="season-dot"></span> SEZÓNA ${esc(state.season || '—')}`;
const initialSideSeason = $('.club-info small'); if (initialSideSeason) initialSideSeason.textContent = `Sezóna ${state.season || '—'}`;
render();
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('SIDEOUT: offline režim není dostupný.',error)));
}
