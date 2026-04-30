// Inputs clavier + souris (FPS).
// Y axis : convention naturelle — souris vers le haut = on regarde en haut.
// Les bindings sont lus depuis keybindings.js (mutables via Settings).

import * as THREE from 'three';
import { matches } from './keybindings.js';

export function createControls(domElement) {
  const keys = new Set();
  let yaw = 0;
  let pitch = 0; // 0 = horizontal, positif = haut, négatif = bas
  let pointerLocked = false;

  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup',   (e) => keys.delete(e.code));

  domElement.addEventListener('click', () => {
    if (!pointerLocked) domElement.requestPointerLock?.();
  });

  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === domElement;
  });

  document.addEventListener('mousemove', (e) => {
    if (!pointerLocked) return;
    yaw -= e.movementX * 0.0025;
    // Y NATUREL : souris vers le haut (movementY < 0) = pitch positif = on regarde en haut
    pitch -= e.movementY * 0.0025;
    const lim = Math.PI / 2 - 0.1;
    if (pitch > lim) pitch = lim;
    if (pitch < -lim) pitch = -lim;
  });

  function getMoveVector() {
    let mx = 0, mz = 0;
    if (anyKey('forward')) mz -= 1;
    if (anyKey('back'))    mz += 1;
    if (anyKey('left'))    mx -= 1;
    if (anyKey('right'))   mx += 1;
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }
    return new THREE.Vector2(mx, mz);
  }

  // Vrai si une touche bindée à cette action est appuyée
  function anyKey(action) {
    for (const code of keys) if (matches(action, code)) return true;
    return false;
  }

  return {
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get pointerLocked() { return pointerLocked; },
    isJumpPressed:   () => anyKey('jump'),
    isSprintPressed: () => anyKey('sprint'),
    getMoveVector,
    isAction: (action) => anyKey(action),
    isCode:   (code) => keys.has(code),
  };
}
