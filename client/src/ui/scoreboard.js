// Scoreboard : overlay affiché tant que la touche est maintenue (Tab par défaut).
// Affiche pseudo, kills, ping (estimé), spell équipé.

import { getSpellInfo, rarityStyle } from '../spells/spell_database.js';

let root = null;
let body = null;

export function initScoreboard() {
  if (root) return api;
  root = document.createElement('div');
  root.id = 'scoreboard';
  Object.assign(root.style, {
    position: 'absolute', inset: '0', display: 'none',
    alignItems: 'flex-start', justifyContent: 'center', paddingTop: '60px',
    background: 'rgba(0,0,0,.55)', zIndex: '15', pointerEvents: 'none',
    color: '#fff', fontFamily: 'system-ui',
  });

  const panel = document.createElement('div');
  Object.assign(panel.style, {
    background: 'rgba(20,20,32,.92)', borderRadius: '12px', padding: '16px 20px',
    minWidth: '460px', maxWidth: '90vw',
  });
  const title = document.createElement('h3');
  title.textContent = '🏆 Scoreboard';
  title.style.marginBottom = '8px';
  panel.appendChild(title);

  const head = document.createElement('div');
  Object.assign(head.style, {
    display: 'grid', gridTemplateColumns: '1fr 80px 80px 200px',
    fontSize: '12px', opacity: .7, padding: '4px 6px', borderBottom: '1px solid #333',
  });
  head.innerHTML = '<div>Joueur</div><div>Kills</div><div>HP</div><div>Spell équipé</div>';
  panel.appendChild(head);

  body = document.createElement('div');
  panel.appendChild(body);

  root.appendChild(panel);
  document.body.appendChild(root);
  return api;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderRows(playersArr, mySessionId) {
  if (!body) return;
  const sorted = playersArr.slice().sort((a, b) => b.kills - a.kills);
  body.innerHTML = '';
  for (const { sid, p } of sorted) {
    const row = document.createElement('div');
    Object.assign(row.style, {
      display: 'grid', gridTemplateColumns: '1fr 80px 80px 200px',
      padding: '6px', alignItems: 'center', fontSize: '14px',
      background: sid === mySessionId ? 'rgba(80,120,200,.15)' : 'transparent',
      borderBottom: '1px solid #222',
    });
    const info = p.equippedSpellId ? getSpellInfo(p.equippedSpellId) : null;
    const rs = info ? rarityStyle(info.rarity) : null;
    row.innerHTML = `
      <div>${escapeHtml(p.pseudo || '?')}${sid === mySessionId ? ' <span style="opacity:.6;font-size:11px">(toi)</span>' : ''}</div>
      <div>${p.kills}</div>
      <div>${p.alive ? Math.round(p.hp) + '/' + p.maxHp : '<span style="opacity:.4">mort</span>'}</div>
      <div>${info
        ? `<span style="color:${rs.color}">${info.icon} ${escapeHtml(info.displayName)}</span>`
        : '<span style="opacity:.4">aucun</span>'}</div>
    `;
    body.appendChild(row);
  }
}

const api = {
  show() { root.style.display = 'flex'; },
  hide() { root.style.display = 'none'; },
  update(playersArr, mySessionId) { renderRows(playersArr, mySessionId); },
  isOpen() { return root && root.style.display === 'flex'; },
};

export const scoreboard = api;
