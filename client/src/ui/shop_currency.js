// UI du Shop A : pièces -> upgrades
// On affiche une grille avec niveau/cap/coût pour chaque upgrade.
// Le client envoie 'shop_buy_coin' au serveur, qui valide et renvoie un snapshot.

let root = null;
let onClose = null;
let sendBuy = null;

export function initCoinShop({ onBuy, onCloseShop }) {
  if (root) return api;
  root = document.createElement('div');
  root.id = 'shop-coins';
  Object.assign(root.style, {
    position: 'absolute', inset: '0', background: 'rgba(0,0,0,.6)',
    display: 'none', zIndex: '30', pointerEvents: 'auto',
    alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: 'system-ui',
  });

  const panel = document.createElement('div');
  Object.assign(panel.style, {
    background: '#1c1c2c', borderRadius: '14px', padding: '20px 24px',
    minWidth: '460px', maxWidth: '90vw',
  });
  root.appendChild(panel);

  const title = document.createElement('h2');
  title.textContent = '💰 Shop — Pièces';
  panel.appendChild(title);

  const balance = document.createElement('div');
  balance.id = 'shop-coins-balance';
  balance.style.marginTop = '4px';
  balance.style.opacity = .8;
  panel.appendChild(balance);

  const list = document.createElement('div');
  list.id = 'shop-coins-list';
  Object.assign(list.style, { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' });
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
    background: bg || '#356', color: '#fff', cursor: 'pointer', fontSize: '14px',
  };
}

function render(snapshot) {
  document.getElementById('shop-coins-balance').textContent = `💰 ${snapshot.coins} pièces`;
  const list = document.getElementById('shop-coins-list');
  list.innerHTML = '';
  for (const [, u] of Object.entries(snapshot.upgrades)) {
    const row = document.createElement('div');
    Object.assign(row.style, {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      background: '#262640', padding: '10px 12px', borderRadius: '8px',
    });
    const left = document.createElement('div');
    left.innerHTML = `<div style="font-weight:600">${escapeHtml(u.label)}</div>
      <div style="font-size:12px;opacity:.7">Niveau ${u.level} / ${u.cap}</div>`;
    row.appendChild(left);
    const right = document.createElement('div');
    if (u.cost === null) {
      right.textContent = 'Maxé';
      right.style.opacity = .6;
    } else {
      const buy = document.createElement('button');
      buy.textContent = `Acheter — ${u.cost} 💰`;
      const canAfford = snapshot.coins >= u.cost;
      Object.assign(buy.style, btnStyle(canAfford ? '#3a7' : '#553'));
      buy.disabled = !canAfford;
      buy.onclick = () => sendBuy?.(u.id);
      right.appendChild(buy);
    }
    row.appendChild(right);
    list.appendChild(row);
  }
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

export const coinShop = api;
