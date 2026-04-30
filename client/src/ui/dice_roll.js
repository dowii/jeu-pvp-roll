// Animation du dé : 1.5s de rotation, puis reveal du spell pendant ~1.2s, puis hide.
// Plus de picker : le roll remplace direct le spell équipé.

import * as THREE from 'three';
import { getSpellInfo, rarityStyle } from '../spells/spell_database.js';

let overlay = null;
let api = null;

export function initDiceUI() {
  if (overlay) return api;

  overlay = document.createElement('div');
  overlay.id = 'dice-overlay';
  Object.assign(overlay.style, {
    position: 'absolute', inset: '0', display: 'none',
    alignItems: 'center', justifyContent: 'center',
    background: 'rgba(0,0,0,.45)', zIndex: '20',
    flexDirection: 'column', color: '#fff', fontFamily: 'system-ui',
    pointerEvents: 'none',
  });

  const canvas = document.createElement('canvas');
  canvas.width = 220; canvas.height = 220;
  overlay.appendChild(canvas);

  const resultBox = document.createElement('div');
  resultBox.id = 'dice-result';
  Object.assign(resultBox.style, {
    marginTop: '16px', padding: '14px 22px', borderRadius: '10px',
    background: 'rgba(0,0,0,.65)', textAlign: 'center', minWidth: '300px',
    display: 'none',
  });
  overlay.appendChild(resultBox);

  document.body.appendChild(overlay);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(220, 220, false);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 10);
  cam.position.set(0, 0, 4);
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(2, 3, 2); scene.add(dl);

  const dice = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), makeDiceMaterials());
  scene.add(dice);

  let animating = false;
  let animEnd = 0;

  function loop() {
    requestAnimationFrame(loop);
    if (animating) {
      const left = animEnd - performance.now();
      const speed = Math.max(0.02, left / 800);
      dice.rotation.x += 0.18 * speed;
      dice.rotation.y += 0.22 * speed;
      if (left <= 0) animating = false;
    }
    renderer.render(scene, cam);
  }
  loop();

  api = {
    show({ spellId, rarity }) {
      overlay.style.display = 'flex';
      resultBox.style.display = 'none';
      animating = true;
      animEnd = performance.now() + 1500;

      setTimeout(() => {
        const info = getSpellInfo(spellId) || { displayName: spellId, icon: '✨', attacks: [] };
        const rs = rarityStyle(rarity);
        const attacksHtml = info.attacks.map((a, i) =>
          `<div style="margin:2px 0;font-size:13px;opacity:.85">${i + 1}. ${a.icon} ${escapeHtml(a.name)}</div>`
        ).join('');
        resultBox.innerHTML = `
          <div style="font-size:13px;opacity:.7">Nouveau spell équipé</div>
          <div style="font-size:30px;margin:6px 0">${info.icon} ${escapeHtml(info.displayName)}</div>
          <div style="color:${rs.color};font-weight:600;letter-spacing:1px;text-transform:uppercase">${rs.name}</div>
          <div style="margin-top:10px;border-top:1px solid #333;padding-top:8px">${attacksHtml}</div>
        `;
        resultBox.style.display = 'block';
        setTimeout(() => api.hide(), 1500);
      }, 1500);
    },
    hide() { overlay.style.display = 'none'; },
  };
  return api;
}

function makeDiceMaterials() {
  const faces = [1, 2, 3, 4, 5, 6];
  return faces.map((n) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f4e9d0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#222';
    drawDots(ctx, n);
    const tex = new THREE.CanvasTexture(c);
    return new THREE.MeshStandardMaterial({ map: tex });
  });
}
function drawDots(ctx, n) {
  const pos = {
    1: [[64, 64]], 2: [[32, 32], [96, 96]],
    3: [[32, 32], [64, 64], [96, 96]],
    4: [[32, 32], [96, 32], [32, 96], [96, 96]],
    5: [[32, 32], [96, 32], [64, 64], [32, 96], [96, 96]],
    6: [[32, 28], [96, 28], [32, 64], [96, 64], [32, 100], [96, 100]],
  };
  for (const [x, y] of pos[n]) { ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill(); }
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
