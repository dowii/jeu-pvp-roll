// UI du Shop B : kills -> équipements (4 slots : head, body, feet, acc)

let root = null;
let onClose = null;
let sendBuy = null;

export function initKillShop({ onBuy, onCloseShop }) {
  if (root) return api;
  root = document.createElement('div');
  root.id = 'shop-kills';
  Object.assign(root.style, {
    position: 'absolute', inset: '0', background: 'rgba(0,0,0,.6)',
    display: 'none', zIndex: '30', pointerEvents: 'auto',
    alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: 'system-ui',
  });

  const panel = document.createElement('div');
  Object.assign(panel.style, {
    background: '#2a1c1c', borderRadius: '14px', padding: '20px 24px',
    minWidth: '560px', maxWidth: '90vw',
  });
  root.appendChild(panel);

  const title = document.createElement('h2');
  title.textContent = '⚔️ Shop — Kills (Équipement)';
  panel.appendChild(title);

  const balance = document.createElement('div');
  balance.id = 'shop-kills-balance';
  balance.style.marginTop = '4px';
  balance.style.opacity = .8;
  panel.appendChild(balance);

  // Slots actuels
  const slotsRow = document.createElement('div');
  slotsRow.id = 'shop-kills-slots';
  Object.assign(slotsRow.style, { display: 'flex', gap: '10px', marginTop: '12px' });
  panel.appendChild(slotsRow);

  const list = document.createElement('div');
  list.id = 'shop-kills-list';
  Object.assign(list.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '14px' });
  panel.appendChild(list);

  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Fermer (E)';
  Object.assign(closeBtn.style, btnStyle('#444'));
  closeBtn.style.marginTop = '14px';
  closeBtn.onclick = () => { hide(); onClose?.(); };
  panel.appendChild(closeBtn);

  document.body.appendChild(root);

  sendBuy = onBuy;
  onClose = onCloseShop;
  return api;
}

function btnStyle(bg) {
  return {
    padding: '8px 14px', borderRadius: '8px', border: 'none',
    background: bg || '#a44', color: '#fff', cursor: 'pointer', fontSize: '13px',
  };
}

const SLOT_LABELS = { head: 'Casque', body: 'Torse', feet: 'Bottes', acc: 'Accessoire' };

function render(snapshot) {
  document.getElementById('shop-kills-balance').textContent = `⚔️ ${snapshot.kills} kills`;

  const slots = document.getElementById('shop-kills-slots');
  slots.innerHTML = '';
  for (const slotKey of ['head', 'body', 'feet', 'acc']) {
    const cell = document.createElement('div');
    Object.assign(cell.style, {
      flex: '1', background: '#3a2a2a', padding: '8px', borderRadius: '8px',
      textAlign: 'center', fontSize: '12px',
    });
    const itemId = snapshot.equip[slotKey];
    const item = snapshot.items.find(it => it.id === itemId);
    cell.innerHTML = `<div style="opacity:.6">${SLOT_LABELS[slotKey]}</div>
      <div style="font-weight:600;margin-top:4px">${item ? escapeHtml(item.label) : '<i style="opacity:.4">vide</i>'}</div>`;
    slots.appendChild(cell);
  }

  const list = document.getElementById('shop-kills-list');
  list.innerHTML = '';
  for (const item of snapshot.items) {
    const row = document.createElement('div');
    Object.assign(row.style, {
      background: '#3a2a2a', padding: '10px 12px', borderRadius: '8px',
      display: 'flex', flexDirection: 'column', gap: '6px',
    });
    const stats = formatStats(item.stats);
    row.innerHTML = `
      <div style="font-weight:600">${escapeHtml(item.label)}</div>
      <div style="font-size:12px;opacity:.7">Slot : ${SLOT_LABELS[item.slot]}</div>
      <div style="font-size:12px;color:#9c8">${stats}</div>
    `;
    const buy = document.createElement('button');
    const equipped = snapshot.equip[item.slot] === item.id;
    if (equipped) {
      buy.textContent = 'Équipé';
      buy.disabled = true;
      Object.assign(buy.style, btnStyle('#345'));
    } else {
      buy.textContent = `Acheter — ${item.cost} ⚔️`;
      const canAfford = snapshot.kills >= item.cost;
      buy.disabled = !canAfford;
      Object.assign(buy.style, btnStyle(canAfford ? '#a44' : '#553'));
      buy.onclick = () => sendBuy?.(item.id);
    }
    row.appendChild(buy);
    list.appendChild(row);
  }
}

function formatStats(stats) {
  const parts = [];
  if (stats.luck)      parts.push(`Luck +${stats.luck}`);
  if (stats.rollSpeed) parts.push(`Roll Speed +${stats.rollSpeed}`);
  if (stats.maxHp)     parts.push(`HP ${stats.maxHp >= 0 ? '+' : ''}${stats.maxHp}`);
  return parts.join(' · ');
}

const api = {
  show(snapshot) { render(snapshot); root.style.display = 'flex'; },
  hide,
  update(snapshot) { if (root.style.display === 'flex') render(snapshot); },
  isOpen() { return root && root.style.display === 'flex'; },
};
function hide() { if (root) root.style.display = 'none'; }

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const killShop = api;
