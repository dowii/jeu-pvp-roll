// HUD : barre HP + icône du spell équipé + 3 attaques (1/2/3) avec leurs CDs.

import { getSpellInfo, rarityStyle } from '../spells/spell_database.js';

let dom = null;

export function initHUD() {
  if (dom) return dom;

  const bottom = document.createElement('div');
  bottom.id = 'bottom-bar';
  Object.assign(bottom.style, {
    position: 'absolute', left: '50%', bottom: '14px',
    transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: '6px', pointerEvents: 'none', zIndex: '5',
    fontFamily: 'system-ui',
  });

  // Barre HP
  const hpWrap = document.createElement('div');
  Object.assign(hpWrap.style, {
    width: '320px', height: '14px', background: 'rgba(0,0,0,.55)',
    borderRadius: '8px', overflow: 'hidden', border: '1px solid #333',
  });
  const hpBar = document.createElement('div');
  Object.assign(hpBar.style, {
    height: '100%', width: '100%', background: 'linear-gradient(90deg,#ff5566,#ff9966)',
    transition: 'width .15s ease',
  });
  hpWrap.appendChild(hpBar);
  bottom.appendChild(hpWrap);

  // Spell équipé : nom + icône
  const spellLabel = document.createElement('div');
  spellLabel.id = 'spell-label';
  Object.assign(spellLabel.style, {
    color: '#fff', fontSize: '14px', textShadow: '0 0 4px rgba(0,0,0,.7)',
  });
  spellLabel.textContent = 'Aucun spell — appuie sur R';
  bottom.appendChild(spellLabel);

  // 3 slots d'attaques
  const slotsRow = document.createElement('div');
  Object.assign(slotsRow.style, { display: 'flex', gap: '8px' });
  const slotEls = [];
  for (let i = 0; i < 3; i++) {
    const s = document.createElement('div');
    Object.assign(s.style, {
      width: '90px', height: '90px', background: 'rgba(0,0,0,.55)',
      borderRadius: '10px', border: '2px solid #444', position: 'relative',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', color: '#fff', textAlign: 'center', padding: '4px',
    });
    slotsRow.appendChild(s);
    slotEls.push(s);
  }
  bottom.appendChild(slotsRow);

  // Cooldown du roll
  const rollCd = document.createElement('div');
  Object.assign(rollCd.style, { fontSize: '12px', color: '#fff', opacity: .85 });
  rollCd.textContent = '🎲 [R] Roll prêt';
  bottom.appendChild(rollCd);

  document.body.appendChild(bottom);

  // Killfeed
  const killfeed = document.createElement('div');
  killfeed.id = 'killfeed';
  Object.assign(killfeed.style, {
    position: 'absolute', top: '180px', right: '12px',
    display: 'flex', flexDirection: 'column', gap: '4px',
    fontSize: '13px', pointerEvents: 'none', zIndex: '5', color: '#fff',
  });
  document.body.appendChild(killfeed);

  // Coins / Kills
  const hud = document.getElementById('hud');
  const coinsRow = document.createElement('div');
  coinsRow.innerHTML = '💰 Pièces : <span id="hud-coins">0</span>';
  hud.appendChild(coinsRow);
  const killsRow = document.createElement('div');
  killsRow.innerHTML = '⚔️ Kills : <span id="hud-kills">0</span>';
  hud.appendChild(killsRow);

  dom = { hpBar, slotEls, rollCd, spellLabel, killfeed };
  return dom;
}

export function updateHUDFromState(p) {
  if (!dom) return;
  const ratio = Math.max(0, p.hp / Math.max(1, p.maxHp));
  dom.hpBar.style.width = `${ratio * 100}%`;
  document.getElementById('hud-coins').textContent = String(Math.floor(p.coins));
  document.getElementById('hud-kills').textContent = String(p.kills);

  const spellId = p.equippedSpellId;
  const info = spellId ? getSpellInfo(spellId) : null;

  if (info) {
    const rs = rarityStyle(info.rarity);
    dom.spellLabel.innerHTML = `<span style="color:${rs.color};font-weight:600">${info.icon} ${info.displayName}</span>
      <span style="opacity:.6;font-size:12px"> · ${rs.name}</span>`;
    const cds = [p.atk0Cd || 0, p.atk1Cd || 0, p.atk2Cd || 0];
    for (let i = 0; i < 3; i++) {
      const slot = dom.slotEls[i];
      const atk = info.attacks[i];
      const rs = rarityStyle(info.rarity);
      slot.style.borderColor = rs.color;
      slot.innerHTML = `
        <div style="position:absolute;top:2px;left:6px;font-size:11px;opacity:.7">${i + 1}</div>
        <div style="font-size:24px">${atk.icon}</div>
        <div style="font-size:11px;line-height:1.1;margin-top:2px;opacity:.9">${escapeHtml(atk.name)}</div>
      `;
      const cd = cds[i] || 0;
      if (cd > 0) {
        const mask = document.createElement('div');
        Object.assign(mask.style, {
          position: 'absolute', inset: '0', background: 'rgba(0,0,0,.65)',
          borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: '20px', fontWeight: '700',
        });
        mask.textContent = cd.toFixed(1);
        slot.appendChild(mask);
      }
    }
  } else {
    dom.spellLabel.textContent = 'Aucun spell — appuie sur R';
    for (let i = 0; i < 3; i++) {
      dom.slotEls[i].innerHTML = `
        <div style="position:absolute;top:2px;left:6px;font-size:11px;opacity:.5">${i + 1}</div>
        <div style="opacity:.3;font-size:12px">vide</div>`;
      dom.slotEls[i].style.borderColor = '#444';
    }
  }

  if (p.rollCooldown > 0) {
    dom.rollCd.textContent = `🎲 [R] dans ${p.rollCooldown.toFixed(1)}s`;
    dom.rollCd.style.opacity = .55;
  } else {
    dom.rollCd.textContent = '🎲 [R] Roll prêt';
    dom.rollCd.style.opacity = .9;
  }
}

export function pushKillfeed(text) {
  if (!dom) return;
  const row = document.createElement('div');
  Object.assign(row.style, {
    background: 'rgba(0,0,0,.55)', padding: '4px 8px', borderRadius: '6px', transition: 'opacity .4s',
  });
  row.textContent = text;
  dom.killfeed.appendChild(row);
  while (dom.killfeed.children.length > 5) dom.killfeed.removeChild(dom.killfeed.firstChild);
  setTimeout(() => { row.style.opacity = '0'; }, 6000);
  setTimeout(() => { row.remove(); }, 6500);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
