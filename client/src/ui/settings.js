// Onglet Paramètres : édition des bindings clavier.
// Cliquer sur une touche d'une action -> "Press a key" -> enregistre le code.
// Bouton "Reset défauts" + "Fermer" (ou touche O / Escape).

import {
  ACTION_LABELS, getBindings, setBinding, resetBindings, getBinding,
} from '../input/keybindings.js';

let root = null;
let onCloseCb = null;
let listening = null; // { action, slotIndex } ou null

export function initSettings({ onClose }) {
  if (root) return api;

  root = document.createElement('div');
  root.id = 'settings';
  Object.assign(root.style, {
    position: 'absolute', inset: '0', background: 'rgba(0,0,0,.65)',
    display: 'none', zIndex: '40', alignItems: 'center', justifyContent: 'center',
    color: '#fff', fontFamily: 'system-ui', pointerEvents: 'auto',
  });

  const panel = document.createElement('div');
  Object.assign(panel.style, {
    background: '#1a1a26', borderRadius: '14px', padding: '22px 26px',
    minWidth: '520px', maxWidth: '90vw', maxHeight: '85vh', overflow: 'auto',
  });
  root.appendChild(panel);

  const title = document.createElement('h2');
  title.textContent = '⚙️ Paramètres — Touches';
  panel.appendChild(title);

  const subtitle = document.createElement('div');
  subtitle.style.opacity = '.7';
  subtitle.style.fontSize = '12px';
  subtitle.style.marginBottom = '12px';
  subtitle.textContent = 'Clique sur une touche pour la modifier. Plusieurs touches peuvent être bindées par action.';
  panel.appendChild(subtitle);

  const list = document.createElement('div');
  list.id = 'settings-list';
  Object.assign(list.style, { display: 'flex', flexDirection: 'column', gap: '6px' });
  panel.appendChild(list);

  const footer = document.createElement('div');
  Object.assign(footer.style, { display: 'flex', justifyContent: 'space-between', marginTop: '14px' });

  const resetBtn = document.createElement('button');
  resetBtn.textContent = 'Réinitialiser';
  Object.assign(resetBtn.style, btnStyle('#553'));
  resetBtn.onclick = () => { resetBindings(); render(); };
  footer.appendChild(resetBtn);

  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Fermer (O / Esc)';
  Object.assign(closeBtn.style, btnStyle('#356'));
  closeBtn.onclick = () => api.hide();
  footer.appendChild(closeBtn);
  panel.appendChild(footer);

  document.body.appendChild(root);

  onCloseCb = onClose;
  // Capture clavier (utilisé en mode "écoute") ; on l'attache au document directement
  // pour ne pas dépendre du focus du panneau.
  window.addEventListener('keydown', onKeyDownListening, true);
  return api;
}

function onKeyDownListening(e) {
  if (!listening) return;
  // Capture brut : enregistre le code et bloque la propagation
  e.preventDefault();
  e.stopPropagation();
  // Touches spéciales à ignorer/escape
  if (e.code === 'Escape') { listening = null; render(); return; }
  const { action, slotIndex } = listening;
  const binds = getBinding(action).slice();
  if (slotIndex >= binds.length) binds.push(e.code);
  else binds[slotIndex] = e.code;
  // Dédoublonne
  setBinding(action, Array.from(new Set(binds)));
  listening = null;
  render();
}

function render() {
  const list = document.getElementById('settings-list');
  if (!list) return;
  list.innerHTML = '';
  const all = getBindings();
  for (const [action, label] of Object.entries(ACTION_LABELS)) {
    const codes = all[action] || [];
    const row = document.createElement('div');
    Object.assign(row.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '10px', padding: '6px 8px', borderRadius: '8px', background: '#262640',
    });
    const lbl = document.createElement('div');
    lbl.textContent = label;
    lbl.style.flex = '1';
    row.appendChild(lbl);

    const btnsWrap = document.createElement('div');
    Object.assign(btnsWrap.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });

    // Boutons pour les codes existants (cliquables = remap)
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      const b = document.createElement('button');
      b.textContent = displayKey(code);
      Object.assign(b.style, btnStyle(listening?.action === action && listening?.slotIndex === i ? '#a82' : '#444'));
      b.onclick = (e) => { e.stopPropagation(); listening = { action, slotIndex: i }; render(); };
      btnsWrap.appendChild(b);

      // Petit X pour supprimer ce binding
      const x = document.createElement('button');
      x.textContent = '×';
      Object.assign(x.style, { ...btnStyle('#622'), padding: '4px 8px', marginLeft: '-3px' });
      x.title = 'Retirer';
      x.onclick = (e) => {
        e.stopPropagation();
        const next = codes.slice();
        next.splice(i, 1);
        setBinding(action, next.length ? next : [codes[i]]); // garde au moins 1
        if (next.length) setBinding(action, next);
        render();
      };
      btnsWrap.appendChild(x);
    }
    // Bouton "+ Ajouter"
    const addB = document.createElement('button');
    addB.textContent = '+';
    Object.assign(addB.style, { ...btnStyle('#284'), padding: '4px 10px' });
    addB.onclick = (e) => { e.stopPropagation(); listening = { action, slotIndex: codes.length }; render(); };
    btnsWrap.appendChild(addB);

    row.appendChild(btnsWrap);
    list.appendChild(row);
  }
}

function displayKey(code) {
  // Affiche un label lisible plutôt que le KeyboardEvent.code brut
  if (code.startsWith('Key'))   return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return '↑↓←→'[['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(code)] || code;
  if (code === 'Space')         return 'Espace';
  if (code === 'ShiftLeft')     return 'Shift G';
  if (code === 'ShiftRight')    return 'Shift D';
  if (code === 'ControlLeft')   return 'Ctrl G';
  if (code === 'ControlRight')  return 'Ctrl D';
  if (code === 'AltLeft')       return 'Alt G';
  if (code === 'AltRight')      return 'Alt D';
  if (code === 'Tab')           return 'Tab';
  if (code === 'Escape')        return 'Esc';
  if (code === 'Enter')         return 'Entrée';
  return code;
}

function btnStyle(bg) {
  return {
    padding: '6px 12px', borderRadius: '6px', border: 'none',
    background: bg || '#444', color: '#fff', cursor: 'pointer', fontSize: '13px',
  };
}

const api = {
  show() { listening = null; render(); root.style.display = 'flex'; },
  hide() { listening = null; root.style.display = 'none'; onCloseCb?.(); },
  isOpen() { return root && root.style.display === 'flex'; },
  toggle() { if (api.isOpen()) api.hide(); else api.show(); },
};

export const settingsUI = api;
