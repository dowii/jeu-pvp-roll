// Scène de jeu : Three.js + Colyseus + UI en vue FPS
// Touches dynamiques (rebindables via paramètres O).

import * as THREE from 'three';
import { buildWorld } from '../entities/world.js';
import { createPlayerMesh, animatePlayer } from '../entities/player.js';
import { createControls } from '../input/controls.js';
import { matches } from '../input/keybindings.js';
import { connectToServer, sendInput } from '../network/colyseus_client.js';
import { SPAWN_POINTS } from '../../../shared/constants.js';
import { initDiceUI } from '../ui/dice_roll.js';
import { initHUD, updateHUDFromState, pushKillfeed } from '../ui/hud.js';
import {
  createProjectileMesh, attachProjectileTrail, detachProjectileTrail, updateProjectileTrail,
  spawnHitFlash, spawnHealRing,
  spawnExplosion, spawnHealCrystals, spawnSeismicWave,
  spawnDashFeathers, spawnTornado, spawnGust,
  spawnLightningBolt, spawnLightningChain, spawnOverload,
  spawnIceShards, spawnFreeze, spawnBlizzard,
  spawnBloodSplash, spawnBloodDrain, spawnBloodRitual,
  spawnShadowZone,
  spawnShield, spawnTaunt,
  spawnRageAura, spawnSmash,
  triggerCataclysm, triggerChronos, triggerCosmic, triggerRealityBreak,
} from '../entities/spell_visual.js';
import { coinShop, initCoinShop } from '../ui/shop_currency.js';
import { killShop, initKillShop } from '../ui/shop_kills.js';
import { settingsUI, initSettings } from '../ui/settings.js';
import { scoreboard, initScoreboard } from '../ui/scoreboard.js';
import { sfx, unlockAudioOnFirstInteraction } from '../ui/sfx.js';

const SHOP_COINS_POS = { x: -15, z: -25 };
const INTERACT_DIST = 4;
const EYE_HEIGHT = 1.7;

export async function startGame({ pseudo, serverUrl }) {
  unlockAudioOnFirstInteraction();

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 80, 200);

  const camera = new THREE.PerspectiveCamera(85, window.innerWidth / window.innerHeight, 0.05, 500);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(50, 80, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -80; sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
  scene.add(sun);

  scene.add(buildWorld());

  const localPlayer = new THREE.Group();
  const startSpawn = SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
  localPlayer.position.set(startSpawn.x, 0, startSpawn.z);
  scene.add(localPlayer);

  const controls = createControls(renderer.domElement);
  const localState = { velocityY: 0, onGround: true };
  const GRAVITY = 18;
  const JUMP_VELOCITY = 7;

  const otherPlayers = new Map();
  const projectileMeshes = new Map();
  const coneMeshes = new Map();
  const meteorTelegraphs = new Map();
  const attackCdLocal = [0, 0, 0];

  // ===== Connexion =====
  let room;
  try { room = await connectToServer(serverUrl, pseudo); }
  catch (err) { throw new Error('Impossible de joindre le serveur : ' + err.message); }
  const mySessionId = room.sessionId;
  console.log('[net] connecté, sessionId =', mySessionId);

  initHUD();
  const dice = initDiceUI();
  initCoinShop({ onBuy: (id) => { sfx.shopBuy(); room.send('shop_buy_coin', { upgradeId: id }); }, onCloseShop: () => relockPointer() });
  initKillShop({ onBuy: (id) => { sfx.shopBuy(); room.send('shop_buy_kill', { itemId: id }); }, onCloseShop: () => relockPointer() });
  initSettings({ onClose: () => relockPointer() });
  initScoreboard();

  // Track HP local pour détecter la mort et jouer le SFX
  let lastAlive = true;
  let lastHp = 100;

  // ===== State sync =====
  room.state.players.onAdd((player, sessionId) => {
    if (sessionId === mySessionId) {
      localPlayer.position.set(player.x, player.y, player.z);
      lastAlive = player.alive;
      lastHp = player.hp;
      player.onChange(() => {
        const dx = player.x - localPlayer.position.x;
        const dz = player.z - localPlayer.position.z;
        if (Math.hypot(dx, dz) > 30) localPlayer.position.set(player.x, player.y, player.z);
        if (lastAlive && !player.alive) sfx.death();
        if (player.hp < lastHp - 1) sfx.hit();
        lastAlive = player.alive;
        lastHp = player.hp;
      });
      return;
    }
    const mesh = createPlayerMesh({ pseudo: player.pseudo || 'Joueur', seed: sessionId });
    mesh.position.set(player.x, player.y, player.z);
    mesh.userData.targetPos.set(player.x, player.y, player.z);
    scene.add(mesh);
    otherPlayers.set(sessionId, mesh);

    player.onChange(() => {
      mesh.userData.targetPos.set(player.x, player.y, player.z);
      mesh.userData.targetYaw = player.yaw || 0;
      mesh.rotation.z = player.alive ? 0 : Math.PI / 2;
      applyInvisibility(mesh, player.invisible);
    });

    refreshPlayerList();
  });

  room.state.players.onRemove((_p, sid) => {
    if (sid === mySessionId) return;
    const mesh = otherPlayers.get(sid);
    if (mesh) { scene.remove(mesh); otherPlayers.delete(sid); }
    refreshPlayerList();
  });

  room.onLeave(() => console.warn('[net] déconnecté'));

  // ===== Messages =====
  room.onMessage('roll_result', (msg) => {
    sfx.rollResult(msg.rarity);
    dice.show({ spellId: msg.spellId, rarity: msg.rarity });
  });
  room.onMessage('roll_denied', (msg) => console.log('[roll] denied:', msg.reason));
  room.onMessage('cast_denied', (msg) => console.log('[cast] denied:', msg.reason, 'slot', msg.slot));

  room.onMessage('proj_state', (msg) => {
    const seenProj = new Set();
    for (const p of (msg.projs || [])) {
      seenProj.add(p.id);
      let mesh = projectileMeshes.get(p.id);
      if (!mesh) {
        mesh = createProjectileMesh(p.spellId || '', p.color || 0xff5522);
        scene.add(mesh);
        attachProjectileTrail(scene, mesh);
        projectileMeshes.set(p.id, mesh);
      }
      mesh.userData.target = mesh.userData.target || new THREE.Vector3();
      mesh.userData.target.set(p.x, p.y, p.z);
      if (!mesh.userData.initialized) { mesh.position.set(p.x, p.y, p.z); mesh.userData.initialized = true; }
    }
    for (const [id, mesh] of projectileMeshes) {
      if (!seenProj.has(id)) { detachProjectileTrail(scene, mesh); scene.remove(mesh); projectileMeshes.delete(id); }
    }

    const seenCone = new Set();
    for (const c of (msg.cones || [])) {
      seenCone.add(c.id);
      let g = coneMeshes.get(c.id);
      if (!g) {
        // Gueule de bête : 3 cones imbriqués (rouge, orange, jaune) + particules
        const radiusAtEnd = Math.tan(c.halfAngle) * c.range;
        g = new THREE.Group();
        for (let layer = 0; layer < 3; layer++) {
          const r = radiusAtEnd * (1 - layer * 0.25);
          const geo = new THREE.ConeGeometry(r, c.range, 12, 1, true);
          const colors = [0xff2200, 0xff8822, 0xffdd44];
          const mat = new THREE.MeshBasicMaterial({
            color: colors[layer],
            transparent: true,
            opacity: 0.35 + layer * 0.1,
            side: THREE.DoubleSide,
          });
          const cone = new THREE.Mesh(geo, mat);
          g.add(cone);
        }
        scene.add(g);
        coneMeshes.set(c.id, g);
      }
      const center = new THREE.Vector3(c.x, c.y, c.z).add(new THREE.Vector3(c.dirX, 0, c.dirZ).multiplyScalar(c.range / 2));
      g.position.copy(center);
      const tip = new THREE.Vector3(c.x + c.dirX * c.range, c.y, c.z + c.dirZ * c.range);
      g.lookAt(tip);
      g.rotateX(Math.PI / 2);
      // Pulse / rotation pour donner du mouvement
      const time = clock.elapsedTime * 18;
      g.children[0].rotation.y = Math.sin(time) * 0.2;
      g.children[1].rotation.y = -Math.sin(time * 1.3) * 0.25;
      g.children[2].rotation.y = Math.sin(time * 1.7) * 0.3;
    }
    for (const [id, group] of coneMeshes) {
      if (!seenCone.has(id)) {
        scene.remove(group);
        group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        coneMeshes.delete(id);
      }
    }
  });

  room.onMessage('proj_end', ({ id }) => {
    const mesh = projectileMeshes.get(id);
    if (mesh) { detachProjectileTrail(scene, mesh); scene.remove(mesh); projectileMeshes.delete(id); }
  });

  room.onMessage('vfx', (msg) => {
    const targetMesh = msg.target === mySessionId ? localPlayer : otherPlayers.get(msg.target);
    const sid = msg.spellId, slot = msg.slot;

    if (msg.type === 'hit') spawnHitFlash(scene, msg.x, msg.y, msg.z, msg.color || 0xffffff);
    else if (msg.type === 'heal') {
      // 🪨 Pierre slot 1 : cristaux qui jaillissent
      if (sid === 'earth' && slot === 1) { if (targetMesh) spawnHealCrystals(targetMesh); }
      else if (targetMesh) spawnHealRing(targetMesh);
      sfx.heal();
    }
    else if (msg.type === 'cast') {
      spawnHitFlash(scene, msg.x, msg.y, msg.z, msg.color || 0xffffaa);
      sfx.cast();
    }
    else if (msg.type === 'aoe') {
      // Routes par spell+slot pour effets stylés
      if (sid === 'fire' && slot === 2) spawnExplosion(scene, msg.x, msg.z, msg.radius || 4);
      else if (sid === 'earth' && slot === 2) spawnSeismicWave(scene, msg.x, msg.z, msg.radius || 5);
      else if (sid === 'wind' && slot === 1) spawnTornado(scene, msg.x, msg.z, msg.radius || 5, 4, 1000);
      else if (sid === 'storm' && slot === 2) {
        spawnLightningBolt(scene, msg.x, msg.z);
        spawnAoEFlash(scene, msg.x, msg.y, msg.z, msg.radius || 6, 0xeeff66);
      }
      else if (sid === 'frost' && slot === 0) spawnIceShards(scene, msg.x, msg.z, msg.radius || 5);
      else if (sid === 'frost' && slot === 2) spawnBlizzard(scene, msg.x, msg.z, msg.radius || 7, 1500);
      else if (sid === 'blood' && slot === 2) spawnBloodRitual(scene, msg.x, msg.z, msg.radius || 5);
      else if (sid === 'shadow' && slot === 2) spawnShadowZone(scene, msg.x, msg.z, msg.radius || 5, 1500);
      else if (sid === 'berserk' && slot === 2) spawnSmash(scene, msg.x, msg.z, msg.radius || 6);
      else if (sid === 'earthquake_set') {
        spawnSeismicWave(scene, msg.x, msg.z, msg.radius || 5);
        if (slot === 0) triggerCataclysm(scene, msg.x, msg.z, msg.radius || 8);
      }
      else if (sid === 'chronos') triggerChronos(scene, localPlayer);
      else if (sid === 'cosmic') triggerCosmic(scene, msg.x, msg.z, msg.radius || 7);
      else spawnAoEFlash(scene, msg.x, msg.y, msg.z, msg.radius || 5, msg.color || 0xffffff);
    }
    else if (msg.type === 'reality_break') {
      triggerRealityBreak(scene, msg.x, msg.z, msg.radius || 12);
    }
    else if (msg.type === 'meteor_telegraph') {
      const ring = makeTelegraphRing(msg.radius);
      ring.position.set(msg.x, 0.05, msg.z);
      scene.add(ring);
      meteorTelegraphs.set(msg.id, ring);
    }
    else if (msg.type === 'meteor_impact') {
      const ring = meteorTelegraphs.get(msg.id);
      if (ring) { scene.remove(ring); meteorTelegraphs.delete(msg.id); }
      triggerCosmic(scene, msg.x, msg.z, msg.radius || 6);
    }
    else if (msg.type === 'time_god') {
      if (targetMesh) triggerChronos(scene, targetMesh);
    }
    else if (msg.type === 'revive') spawnHitFlash(scene, localPlayer.position.x, 1, localPlayer.position.z, 0x66ffff);
    else if (msg.type === 'invis_start') {
      if (targetMesh) spawnHitFlash(scene, targetMesh.position.x, targetMesh.position.y + 1, targetMesh.position.z, 0x9999ff);
    }
    else if (msg.type === 'dash') {
      // Plumes le long de la trajectoire si Vent
      if (sid === 'wind' && slot === 0 && msg.fromX !== undefined) {
        const fromV = new THREE.Vector3(msg.fromX, 0, msg.fromZ);
        const toV   = new THREE.Vector3(msg.toX,   0, msg.toZ);
        spawnDashFeathers(scene, fromV, toV);
      } else if (targetMesh) spawnHitFlash(scene, targetMesh.position.x, targetMesh.position.y + 1, targetMesh.position.z, msg.color || 0xffffff);
    }
    else if (msg.type === 'buff') {
      if (msg.buff === 'shield' && targetMesh) spawnShield(targetMesh, (msg.duration || 5) * 1000);
      else if (msg.buff === 'rage' && targetMesh) spawnRageAura(targetMesh, (msg.duration || 8) * 1000);
      else if (targetMesh) {
        spawnTaunt(targetMesh);
        if (msg.buff === 'lifesteal') spawnHitFlash(scene, targetMesh.position.x, targetMesh.position.y + 1, targetMesh.position.z, 0xcc2266);
      }
    }
    else if (msg.type === 'respawn') {
      if (targetMesh) spawnHitFlash(scene, targetMesh.position.x, targetMesh.position.y + 1, targetMesh.position.z, 0xffffff);
    }
  });

  room.onMessage('killfeed', (msg) => pushKillfeed(`${msg.killer} ⚔️ ${msg.victim}`));
  room.onMessage('shop_data', (msg) => {
    if (msg.which === 'coins') coinShop.show(msg.snapshot);
    else if (msg.which === 'kills') killShop.show(msg.snapshot);
  });
  room.onMessage('shop_result', (msg) => {
    if (msg.which === 'coins') coinShop.update(msg.snapshot);
    else if (msg.which === 'kills') killShop.update(msg.snapshot);
  });
  room.onMessage('shop_denied', (msg) => console.log('[shop] denied:', msg.reason, msg.which));

  // ===== Inputs (codes via keybindings.js) =====
  const pressedOnce = new Set();
  let nearShopCoins = false;

  window.addEventListener('keydown', (e) => {
    // Tab : empêche le focus shifting de l'onglet
    if (e.code === 'Tab') e.preventDefault();
    // Si le menu de réglages écoute, on lui laisse la main
    if (settingsUI.isOpen()) {
      if (e.code === 'Escape' || matches('settings', e.code)) { settingsUI.hide(); }
      return;
    }
    if (pressedOnce.has(e.code)) return;
    pressedOnce.add(e.code);

    const shopOpen = coinShop.isOpen() || killShop.isOpen();

    // Libérer la souris (Alt par défaut)
    if (matches('unlock_cursor', e.code)) { document.exitPointerLock?.(); return; }

    // Paramètres (O)
    if (matches('settings', e.code)) {
      settingsUI.toggle();
      if (settingsUI.isOpen()) document.exitPointerLock?.();
      return;
    }

    if (shopOpen) {
      if (e.code === 'Escape' || matches('shop_coins', e.code) || matches('shop_kills', e.code)) {
        coinShop.hide(); killShop.hide();
      }
      return;
    }

    if (matches('shop_coins', e.code)) {
      if (nearShopCoins) {
        room.send('shop_open', { which: 'coins' });
        document.exitPointerLock?.();
      }
    } else if (matches('shop_kills', e.code)) {
      room.send('shop_open', { which: 'kills' });
      document.exitPointerLock?.();
    } else if (matches('roll', e.code)) {
      sfx.roll();
      room.send('roll', {});
    } else if (matches('attack1', e.code) || matches('attack2', e.code) || matches('attack3', e.code)) {
      const slot = matches('attack1', e.code) ? 0 : matches('attack2', e.code) ? 1 : 2;
      if (attackCdLocal[slot] > 0) return;
      attackCdLocal[slot] = 0.2;
      // On envoie le vecteur direction de la caméra directement : Three.js getWorldDirection()
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      room.send('cast', {
        slot,
        yaw: controls.yaw, pitch: controls.pitch,
        dx: dir.x, dy: dir.y, dz: dir.z,
      });
    }
  });
  window.addEventListener('keyup', (e) => pressedOnce.delete(e.code));

  // Scoreboard : visible tant que la touche est maintenue
  let scoreVisible = false;
  function updateScoreboard() {
    const pressed = Array.from(pressedOnce).some(code => matches('scoreboard', code))
      // pressedOnce n'est pas idéal pour "hold", on regarde les keys du document
      ;
  }
  // Plus simple : on capte le hold via keydown/keyup directs
  window.addEventListener('keydown', (e) => {
    if (matches('scoreboard', e.code) && !scoreVisible && !settingsUI.isOpen() && !coinShop.isOpen() && !killShop.isOpen()) {
      scoreVisible = true;
      scoreboard.show();
      refreshScoreboard();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (matches('scoreboard', e.code) && scoreVisible) {
      scoreVisible = false;
      scoreboard.hide();
    }
  });

  function refreshScoreboard() {
    const arr = [];
    room.state.players.forEach((p, sid) => arr.push({ sid, p }));
    scoreboard.update(arr, mySessionId);
  }

  // ===== Boucle principale =====
  const clock = new THREE.Clock();
  const tmpForward = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpMove = new THREE.Vector3();

  let lastSent = 0;
  const SEND_INTERVAL = 1 / 20;

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);

    const myState = room.state.players.get(mySessionId);
    const alive = myState ? myState.alive : true;
    const moveSpeed = myState ? (myState.moveSpeed || 5) : 5;
    const shopOpen = coinShop.isOpen() || killShop.isOpen() || settingsUI.isOpen();

    const moveVec = controls.getMoveVector();
    const sprint = controls.isSprintPressed() ? 1.6 : 1;
    const speed = moveSpeed * sprint;

    tmpForward.set(Math.sin(controls.yaw), 0, Math.cos(controls.yaw)).normalize();
    tmpRight.set(tmpForward.z, 0, -tmpForward.x);
    tmpMove.set(0, 0, 0);
    tmpMove.addScaledVector(tmpForward, -moveVec.y);
    tmpMove.addScaledVector(tmpRight, moveVec.x);
    if (tmpMove.lengthSq() > 0) tmpMove.normalize();

    if (alive && !shopOpen) {
      localPlayer.position.x += tmpMove.x * speed * dt;
      localPlayer.position.z += tmpMove.z * speed * dt;
    }

    if (alive && !shopOpen && controls.isJumpPressed() && localState.onGround) {
      localState.velocityY = JUMP_VELOCITY;
      localState.onGround = false;
    }
    localState.velocityY -= GRAVITY * dt;
    localPlayer.position.y += localState.velocityY * dt;
    if (localPlayer.position.y <= 0) { localPlayer.position.y = 0; localState.velocityY = 0; localState.onGround = true; }

    if (alive) localPlayer.rotation.y = controls.yaw;

    // Caméra FPS
    camera.position.set(localPlayer.position.x, localPlayer.position.y + EYE_HEIGHT, localPlayer.position.z);
    const lookDir = new THREE.Vector3(
      Math.sin(controls.yaw) * Math.cos(controls.pitch),
      Math.sin(controls.pitch),
      Math.cos(controls.yaw) * Math.cos(controls.pitch),
    );
    camera.lookAt(camera.position.clone().add(lookDir));

    if (room && (clock.elapsedTime - lastSent) > SEND_INTERVAL) {
      lastSent = clock.elapsedTime;
      sendInput(room, {
        x: localPlayer.position.x, y: localPlayer.position.y, z: localPlayer.position.z,
        yaw: localPlayer.rotation.y,
      });
    }

    for (const [, mesh] of otherPlayers) {
      const target = mesh.userData.targetPos;
      const prev = mesh.position.clone();
      mesh.position.lerp(target, Math.min(1, dt * 12));
      mesh.rotation.y = lerpAngle(mesh.rotation.y, mesh.userData.targetYaw || 0, 0.2);
      const moved = mesh.position.distanceTo(prev) / Math.max(dt, 0.0001);
      animatePlayer(mesh, moved, dt);
    }

    for (const [, mesh] of projectileMeshes) {
      if (mesh.userData.target) mesh.position.lerp(mesh.userData.target, Math.min(1, dt * 18));
      mesh.rotation.x += dt * 6; mesh.rotation.y += dt * 4;
      updateProjectileTrail(mesh, dt);
    }
    for (const [, ring] of meteorTelegraphs) {
      ring.material.opacity = 0.4 + Math.sin(clock.elapsedTime * 6) * 0.3;
    }

    for (let i = 0; i < attackCdLocal.length; i++) if (attackCdLocal[i] > 0) attackCdLocal[i] = Math.max(0, attackCdLocal[i] - dt);

    const dCoins = Math.hypot(localPlayer.position.x - SHOP_COINS_POS.x, localPlayer.position.z - SHOP_COINS_POS.z);
    nearShopCoins = dCoins < INTERACT_DIST;
    const prompt = document.getElementById('interact-prompt');
    if (!shopOpen && !settingsUI.isOpen()) {
      prompt.textContent = nearShopCoins
        ? '[E] Shop Pièces · [B] Shop Kills · [O] Paramètres'
        : '[B] Shop Kills · [O] Paramètres · [Alt] souris · [Tab] score';
      prompt.classList.add('visible');
    } else {
      prompt.classList.remove('visible');
    }

    document.getElementById('crosshair').classList.toggle('visible', !shopOpen);

    if (myState) updateHUDFromState(myState);
    if (scoreVisible) refreshScoreboard();
    updateMiniHUD();

    renderer.render(scene, camera);
  }
  tick();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function refreshPlayerList() {
    const body = document.getElementById('playerlist-body');
    if (!body) return;
    const rows = [`<div class="row"><span>${escapeHtml(pseudo)}</span><span>(toi)</span></div>`];
    for (const [, mesh] of otherPlayers) {
      rows.push(`<div class="row"><span>${escapeHtml(mesh.userData.pseudo)}</span><span></span></div>`);
    }
    body.innerHTML = rows.join('');
    document.getElementById('hud-count').textContent = String(otherPlayers.size + 1);
  }

  function updateMiniHUD() {
    const posEl = document.getElementById('hud-pos');
    if (posEl) posEl.textContent = `${localPlayer.position.x.toFixed(1)}, ${localPlayer.position.z.toFixed(1)}`;
  }

  function relockPointer() {
    setTimeout(() => renderer.domElement.requestPointerLock?.(), 50);
  }
}

function applyInvisibility(group, invisible) {
  group.traverse((obj) => {
    if (!obj.material) return;
    const m = obj.material;
    if (Array.isArray(m)) for (const mm of m) setOpacity(mm, invisible);
    else setOpacity(m, invisible);
  });
}
function setOpacity(mat, invis) {
  if (!mat) return;
  if (invis) { mat.transparent = true; mat.opacity = 0.25; }
  else { mat.opacity = 1.0; mat.transparent = mat.userData?.alwaysTransparent || false; }
}

function spawnAoEFlash(scene, x, y, z, radius, color) {
  const geo = new THREE.RingGeometry(radius * 0.1, radius, 32);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  scene.add(m);
  const t0 = performance.now();
  const dur = 700;
  function step() {
    const t = (performance.now() - t0) / dur;
    if (t >= 1) { scene.remove(m); mat.dispose(); geo.dispose(); return; }
    const s = 1 + t * 0.8; m.scale.set(s, s, s); mat.opacity = 0.7 * (1 - t);
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function makeTelegraphRing(radius) {
  const geo = new THREE.RingGeometry(radius * 0.85, radius, 32);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff4422, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
