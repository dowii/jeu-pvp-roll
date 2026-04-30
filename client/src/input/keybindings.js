// Gestion centrale des keybindings.
// Les bindings sont persistés dans localStorage.
// Chaque action peut avoir un OU plusieurs codes (ex: ZQSD AND WASD).

const STORAGE_KEY = 'pvproll_keybindings_v1';

// Bindings par défaut (codes KeyboardEvent.code)
export const DEFAULT_BINDINGS = {
  forward:        ['KeyW', 'KeyZ', 'ArrowUp'],
  back:           ['KeyS', 'ArrowDown'],
  left:           ['KeyA', 'KeyQ', 'ArrowLeft'],
  right:          ['KeyD', 'ArrowRight'],
  jump:           ['Space'],
  sprint:         ['ShiftLeft', 'ShiftRight'],
  roll:           ['KeyR'],
  attack1:        ['Digit1'],
  attack2:        ['Digit2'],
  attack3:        ['Digit3'],
  shop_coins:     ['KeyE'],
  shop_kills:     ['KeyB'],
  scoreboard:     ['Tab'],
  unlock_cursor:  ['AltLeft', 'AltRight'],
  settings:       ['KeyO'],
};

export const ACTION_LABELS = {
  forward:       'Avancer',
  back:          'Reculer',
  left:          'Gauche',
  right:         'Droite',
  jump:          'Saut',
  sprint:        'Sprint',
  roll:          'Roll de spell',
  attack1:       'Attaque 1',
  attack2:       'Attaque 2',
  attack3:       'Attaque 3',
  shop_coins:    'Shop Pièces (collision)',
  shop_kills:    'Shop Kills (partout)',
  scoreboard:    'Scoreboard (maintenir)',
  unlock_cursor: 'Libérer la souris',
  settings:      'Paramètres',
};

let current = loadBindings();

function loadBindings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw);
    // Merge : on garde les actions par défaut absentes
    const out = cloneDefault();
    for (const k of Object.keys(out)) {
      if (Array.isArray(parsed[k]) && parsed[k].length > 0) out[k] = parsed[k];
    }
    return out;
  } catch (e) {
    return cloneDefault();
  }
}

function cloneDefault() {
  const out = {};
  for (const k of Object.keys(DEFAULT_BINDINGS)) out[k] = DEFAULT_BINDINGS[k].slice();
  return out;
}

export function saveBindings() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch (e) {}
}

export function getBindings() { return current; }

export function getBinding(action) { return current[action] || []; }

export function setBinding(action, codes) {
  current[action] = Array.isArray(codes) ? codes.slice() : [String(codes)];
  saveBindings();
}

export function resetBindings() {
  current = cloneDefault();
  saveBindings();
}

// Vrai si le code passé fait partie des bindings de l'action
export function matches(action, code) {
  const list = current[action] || [];
  return list.includes(code);
}
