// VFX stylisés pour chaque spell, basés sur le brief spell.txt.
// Tous les effets utilisent ScreenPlay style : géométries Three.js + animation procédurale.
//
// Exporte :
//  - createProjectileMesh(spellId, color, scene)  -> projectile + setup d'une trail
//  - updateProjectileTrail(mesh, dt)              -> avance la trail
//  - spawnHitFlash(scene, x, y, z, color)
//  - spawnHealRing(target)                        -> heal old (fallback)
//  - VFX par spell : spawnExplosion, spawnHealCrystals, spawnSeismicWave,
//                    spawnDashFeathers, spawnTornado, spawnGust, spawnLightningBolt,
//                    spawnLightningChain, spawnOverload, spawnIceShards, spawnFreeze,
//                    spawnBlizzard, spawnBloodSplash, spawnBloodDrain, spawnBloodRitual,
//                    spawnShadowBolt, spawnShadowZone, spawnShield, spawnTaunt, spawnWall,
//                    spawnRageAura, spawnCharge, spawnSmash,
//                    triggerCataclysm, triggerChronos, triggerCosmic, triggerRealityBreak

import * as THREE from 'three';

// =====================================================================
// PROJECTILE (avec trail customisée par spell)
// =====================================================================
export function createProjectileMesh(spellId = '', color = 0xff5522) {
  const geo = new THREE.IcosahedronGeometry(0.35, 0);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.3 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.add(new THREE.PointLight(color, 1.4, 8));
  // Trail : 12 segments, FIFO de positions, rendu sous forme de Line/Mesh
  const TRAIL = 14;
  const positions = new Float32Array(TRAIL * 3);
  const linegeo = new THREE.BufferGeometry();
  linegeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const linemat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const line = new THREE.Line(linegeo, linemat);
  mesh.userData.trail = { line, positions, count: TRAIL, idx: 0, history: [] };
  mesh.userData.spellId = spellId;
  return mesh;
}

export function attachProjectileTrail(scene, mesh) {
  if (mesh.userData.trail && !mesh.userData.trail.line.parent) scene.add(mesh.userData.trail.line);
}

export function detachProjectileTrail(scene, mesh) {
  if (mesh.userData.trail?.line?.parent) scene.remove(mesh.userData.trail.line);
}

export function updateProjectileTrail(mesh, dt) {
  const t = mesh.userData.trail;
  if (!t) return;
  t.history.unshift(mesh.position.clone());
  if (t.history.length > t.count) t.history.length = t.count;
  // Effet "serpent dragon" pour le feu : ondulation
  const isDragon = mesh.userData.spellId === 'fire';
  const time = performance.now() * 0.005;
  for (let i = 0; i < t.count; i++) {
    const p = t.history[i] || t.history[t.history.length - 1] || mesh.position;
    let ox = 0, oy = 0;
    if (isDragon && i > 0) {
      ox = Math.sin(time + i * 0.6) * (i / t.count) * 0.6;
      oy = Math.cos(time + i * 0.6) * (i / t.count) * 0.6;
    }
    t.positions[i * 3] = p.x + ox;
    t.positions[i * 3 + 1] = p.y + oy;
    t.positions[i * 3 + 2] = p.z;
  }
  t.line.geometry.attributes.position.needsUpdate = true;
}

// =====================================================================
// HIT FLASH générique
// =====================================================================
export function spawnHitFlash(scene, x, y, z, color = 0xffffff) {
  const geo = new THREE.SphereGeometry(0.5, 12, 12);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  animate(350, (t) => {
    if (t >= 1) { scene.remove(mesh); mat.dispose(); geo.dispose(); return false; }
    const s = 1 + t * 2;
    mesh.scale.set(s, s, s);
    mat.opacity = 0.9 * (1 - t);
    return true;
  });
}

export function spawnHealRing(target) {
  const geo = new THREE.RingGeometry(0.6, 0.9, 24);
  const mat = new THREE.MeshBasicMaterial({ color: 0x55ff88, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  target.add(mesh);
  animate(800, (t) => {
    if (t >= 1) { target.remove(mesh); mat.dispose(); geo.dispose(); return false; }
    mesh.position.y = 0.05 + t * 2.4;
    const s = 1 + t * 0.8; mesh.scale.set(s, s, s);
    mat.opacity = 0.9 * (1 - t);
    return true;
  });
}

// =====================================================================
// 🔥 FEU
// =====================================================================
// Explosion : anneau de feu + fissures lumineuses au sol
export function spawnExplosion(scene, x, z, radius) {
  // Anneau de feu
  const ring = new THREE.RingGeometry(radius * 0.4, radius, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff5522, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const ringMesh = new THREE.Mesh(ring, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(x, 0.06, z);
  scene.add(ringMesh);
  // Fissures
  const cracks = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = radius * 1.1;
    const pts = [
      new THREE.Vector3(x, 0.05, z),
      new THREE.Vector3(x + Math.cos(a) * len, 0.05, z + Math.sin(a) * len),
    ];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.LineBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(g, m);
    scene.add(line);
    cracks.push({ line, g, m });
  }
  animate(750, (t) => {
    if (t >= 1) {
      scene.remove(ringMesh); ring.dispose(); ringMat.dispose();
      for (const c of cracks) { scene.remove(c.line); c.g.dispose(); c.m.dispose(); }
      return false;
    }
    const s = 1 + t * 0.7; ringMesh.scale.set(s, s, s);
    ringMat.opacity = 0.9 * (1 - t);
    for (const c of cracks) c.m.opacity = 0.95 * (1 - t);
    return true;
  });
}

// =====================================================================
// 🪨 PIERRE
// =====================================================================
// Heal : cristaux qui sortent du sol et enveloppent
export function spawnHealCrystals(target) {
  const grp = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const geo = new THREE.OctahedronGeometry(0.25 + Math.random() * 0.15, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0x88ffaa, transparent: true, opacity: 0.85 });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(angle) * 0.9, 0, Math.sin(angle) * 0.9);
    m.userData = { startY: -0.5, geo, mat };
    grp.add(m);
  }
  target.add(grp);
  animate(900, (t) => {
    if (t >= 1) {
      target.remove(grp);
      for (const m of grp.children) { m.userData.geo.dispose(); m.userData.mat.dispose(); }
      return false;
    }
    for (const m of grp.children) {
      m.position.y = -0.5 + t * 2;
      m.rotation.y = t * 4;
      m.userData.mat.opacity = 0.85 * (1 - Math.pow(t, 2));
    }
    return true;
  });
}

// Onde sismique : vague qui parcourt + pics qui jaillissent
export function spawnSeismicWave(scene, x, z, radius) {
  const ring = new THREE.RingGeometry(0.2, 0.5, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x885522, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const ringMesh = new THREE.Mesh(ring, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(x, 0.05, z);
  scene.add(ringMesh);
  // Pics
  const spikes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.2;
    const r = radius * (0.4 + Math.random() * 0.4);
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const sg = new THREE.ConeGeometry(0.3, 1.6, 5);
    const sm = new THREE.MeshStandardMaterial({ color: 0x665544 });
    const sp = new THREE.Mesh(sg, sm);
    sp.position.set(px, -1, pz);
    scene.add(sp);
    spikes.push({ sp, sg, sm, target: 0.8 });
  }
  animate(800, (t) => {
    if (t >= 1) {
      scene.remove(ringMesh); ring.dispose(); ringMat.dispose();
      for (const s of spikes) { scene.remove(s.sp); s.sg.dispose(); s.sm.dispose(); }
      return false;
    }
    const s = 1 + t * (radius / 0.5); ringMesh.scale.set(s, s, s);
    ringMat.opacity = 0.8 * (1 - t);
    for (const s2 of spikes) {
      s2.sp.position.y = -1 + Math.min(1.8, t * 5) * s2.target;
      if (t > 0.6) s2.sm.opacity = 1 - (t - 0.6) / 0.4;
      s2.sm.transparent = true;
    }
    return true;
  });
}

// =====================================================================
// 💨 VENT
// =====================================================================
// Dash : traînée de plumes/air compressé
export function spawnDashFeathers(scene, fromV, toV) {
  const feathers = [];
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(fromV, toV, t);
    p.y += 1.0 + (Math.random() - 0.5) * 0.4;
    p.x += (Math.random() - 0.5) * 0.4;
    p.z += (Math.random() - 0.5) * 0.4;
    const g = new THREE.PlaneGeometry(0.3, 0.6);
    const m = new THREE.MeshBasicMaterial({ color: 0xeeffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const f = new THREE.Mesh(g, m);
    f.position.copy(p);
    f.rotation.set(Math.random(), Math.random(), Math.random());
    scene.add(f);
    feathers.push({ f, g, m, vy: 0.5 + Math.random() });
  }
  animate(800, (t) => {
    if (t >= 1) {
      for (const f of feathers) { scene.remove(f.f); f.g.dispose(); f.m.dispose(); }
      return false;
    }
    for (const f of feathers) {
      f.f.position.y += f.vy * 0.02;
      f.f.rotation.y += 0.05;
      f.m.opacity = 0.8 * (1 - t);
    }
    return true;
  });
}

// Tornade : mini cyclone avec débris
export function spawnTornado(scene, x, z, radius, height = 4, duration = 800) {
  const grp = new THREE.Group();
  const parts = [];
  for (let i = 0; i < 24; i++) {
    const r = (Math.random() * 0.6 + 0.3) * radius;
    const a = Math.random() * Math.PI * 2;
    const y = Math.random() * height;
    const g = new THREE.BoxGeometry(0.15 + Math.random() * 0.15, 0.15, 0.15);
    const m = new THREE.MeshBasicMaterial({ color: 0xddeeff, transparent: true, opacity: 0.7 });
    const p = new THREE.Mesh(g, m);
    p.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    grp.add(p);
    parts.push({ p, g, m, baseR: r, baseA: a, baseY: y });
  }
  grp.position.set(x, 0, z);
  scene.add(grp);
  animate(duration, (t) => {
    if (t >= 1) {
      scene.remove(grp);
      for (const p of parts) { p.g.dispose(); p.m.dispose(); }
      return false;
    }
    const time = t * 6;
    for (const p of parts) {
      const r = p.baseR * (1 - t * 0.4);
      const a = p.baseA + time;
      p.p.position.set(Math.cos(a) * r, (p.baseY + t * 2) % height, Math.sin(a) * r);
      p.m.opacity = 0.7 * (1 - t);
    }
    return true;
  });
}

// Bourrasque : mur d'air visible (distortion)
export function spawnGust(scene, fromV, toV) {
  const dist = fromV.distanceTo(toV);
  const g = new THREE.PlaneGeometry(2.0, 1.5);
  const m = new THREE.MeshBasicMaterial({ color: 0xaaeeff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const wall = new THREE.Mesh(g, m);
  wall.position.copy(fromV).add(new THREE.Vector3(0, 1.0, 0));
  const dir = new THREE.Vector3().subVectors(toV, fromV).normalize();
  wall.lookAt(toV.clone().add(new THREE.Vector3(0, 1, 0)));
  scene.add(wall);
  const t0 = performance.now();
  const dur = 350;
  const step = () => {
    const t = (performance.now() - t0) / dur;
    if (t >= 1) { scene.remove(wall); g.dispose(); m.dispose(); return; }
    wall.position.copy(fromV.clone().add(dir.clone().multiplyScalar(t * dist))).add(new THREE.Vector3(0, 1, 0));
    m.opacity = 0.55 * (1 - t);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// =====================================================================
// ⚡ FOUDRE
// =====================================================================
// Eclair vertical
export function spawnLightningBolt(scene, x, z) {
  const seg = 8;
  const top = new THREE.Vector3(x + (Math.random() - 0.5) * 1, 18, z + (Math.random() - 0.5) * 1);
  const bot = new THREE.Vector3(x, 0, z);
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = new THREE.Vector3().lerpVectors(top, bot, t);
    if (i > 0 && i < seg) {
      p.x += (Math.random() - 0.5) * 0.8;
      p.z += (Math.random() - 0.5) * 0.8;
    }
    pts.push(p);
  }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = new THREE.LineBasicMaterial({ color: 0xffffaa, transparent: true, opacity: 1, linewidth: 3 });
  const line = new THREE.Line(g, m);
  scene.add(line);
  // Nuage
  const cloud = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x444466, transparent: true, opacity: 0.6 }));
  cloud.position.set(x, 18, z);
  scene.add(cloud);
  animate(280, (t) => {
    if (t >= 1) { scene.remove(line); scene.remove(cloud); g.dispose(); m.dispose(); cloud.geometry.dispose(); cloud.material.dispose(); return false; }
    m.opacity = 1 - t;
    cloud.material.opacity = 0.6 * (1 - t);
    return true;
  });
}

// Chaîne d'éclairs entre points
export function spawnLightningChain(scene, points) {
  if (!points || points.length < 2) return;
  const lines = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const seg = 6;
    const pts = [];
    for (let j = 0; j <= seg; j++) {
      const t = j / seg;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      if (j > 0 && j < seg) { p.x += (Math.random() - 0.5) * 0.4; p.y += (Math.random() - 0.5) * 0.4; p.z += (Math.random() - 0.5) * 0.4; }
      pts.push(p);
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.LineBasicMaterial({ color: 0xeeff66, transparent: true, opacity: 1 });
    const line = new THREE.Line(g, m);
    scene.add(line);
    lines.push({ line, g, m });
  }
  animate(220, (t) => {
    if (t >= 1) { for (const l of lines) { scene.remove(l.line); l.g.dispose(); l.m.dispose(); } return false; }
    for (const l of lines) l.m.opacity = 1 - t;
    return true;
  });
}

// Overload : aura électrique + explosion
export function spawnOverload(target, scene) {
  const aura = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xeeff66, transparent: true, opacity: 0.4, wireframe: true }));
  target.add(aura);
  animate(900, (t) => {
    if (t >= 1) { target.remove(aura); aura.geometry.dispose(); aura.material.dispose(); return false; }
    const s = 1 + t * 1.5; aura.scale.set(s, s, s);
    aura.material.opacity = 0.4 * (1 - t);
    return true;
  });
}

// =====================================================================
// ❄️ GLACE
// =====================================================================
export function spawnIceShards(scene, x, z, radius) {
  const shards = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const g = new THREE.ConeGeometry(0.25, 1.4, 5);
    const m = new THREE.MeshStandardMaterial({ color: 0xaaeeff, transparent: true, opacity: 0.9 });
    const s = new THREE.Mesh(g, m);
    s.position.set(x + Math.cos(a) * r, -1, z + Math.sin(a) * r);
    s.rotation.z = (Math.random() - 0.5) * 0.5;
    scene.add(s);
    shards.push({ s, g, m });
  }
  animate(900, (t) => {
    if (t >= 1) { for (const sh of shards) { scene.remove(sh.s); sh.g.dispose(); sh.m.dispose(); } return false; }
    for (const sh of shards) {
      sh.s.position.y = -1 + Math.min(1.8, t * 6) * 0.9;
      if (t > 0.6) sh.m.opacity = 1 - (t - 0.6) / 0.4;
    }
    return true;
  });
}

// Freeze : prison de glace
export function spawnFreeze(target) {
  const grp = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.2, 2.2, 0.2);
    const m = new THREE.MeshStandardMaterial({ color: 0xccddff, transparent: true, opacity: 0.6 });
    const bar = new THREE.Mesh(g, m);
    bar.position.set(Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9);
    grp.add(bar);
  }
  target.add(grp);
  animate(2000, (t) => {
    if (t >= 1) {
      target.remove(grp);
      grp.children.forEach((b) => { b.geometry.dispose(); b.material.dispose(); });
      return false;
    }
    if (t > 0.7) for (const b of grp.children) b.material.opacity = 0.6 * (1 - (t - 0.7) / 0.3);
    return true;
  });
}

// Blizzard : tempête (snowflakes + voile)
export function spawnBlizzard(scene, x, z, radius, duration = 1500) {
  const grp = new THREE.Group();
  const parts = [];
  for (let i = 0; i < 40; i++) {
    const g = new THREE.SphereGeometry(0.06 + Math.random() * 0.04, 6, 6);
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
    const p = new THREE.Mesh(g, m);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    p.position.set(Math.cos(a) * r, Math.random() * 4, Math.sin(a) * r);
    grp.add(p);
    parts.push({ p, g, m, vy: -0.5 - Math.random(), vx: (Math.random() - 0.5) * 0.3 });
  }
  grp.position.set(x, 0, z);
  scene.add(grp);
  animate(duration, (t) => {
    if (t >= 1) {
      scene.remove(grp);
      for (const p of parts) { p.g.dispose(); p.m.dispose(); }
      return false;
    }
    for (const p of parts) {
      p.p.position.y += p.vy * 0.05;
      p.p.position.x += p.vx * 0.05;
      if (p.p.position.y < 0) p.p.position.y = 4;
      p.m.opacity = 0.7 * (1 - t);
    }
    return true;
  });
}

// =====================================================================
// 🩸 SANG
// =====================================================================
export function spawnBloodSplash(scene, x, y, z) {
  const drops = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.SphereGeometry(0.12 + Math.random() * 0.08, 6, 6);
    const m = new THREE.MeshBasicMaterial({ color: 0xaa1133 });
    const d = new THREE.Mesh(g, m);
    d.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2;
    const v = 2 + Math.random() * 2;
    drops.push({ d, g, m, vx: Math.cos(a) * v, vy: 1 + Math.random() * 2, vz: Math.sin(a) * v });
    scene.add(d);
  }
  animate(700, (t) => {
    if (t >= 1) {
      for (const d of drops) { scene.remove(d.d); d.g.dispose(); d.m.dispose(); }
      return false;
    }
    for (const d of drops) {
      d.d.position.x += d.vx * 0.03;
      d.d.position.z += d.vz * 0.03;
      d.vy -= 0.18;
      d.d.position.y += d.vy * 0.03;
    }
    return true;
  });
}

export function spawnBloodDrain(scene, fromV, toV) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const p = new THREE.Vector3().lerpVectors(fromV, toV, t);
    p.y += Math.sin(t * Math.PI) * 1.0;
    pts.push(p);
  }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = new THREE.LineBasicMaterial({ color: 0xcc2266, transparent: true, opacity: 1 });
  const line = new THREE.Line(g, m);
  scene.add(line);
  animate(450, (t) => {
    if (t >= 1) { scene.remove(line); g.dispose(); m.dispose(); return false; }
    m.opacity = 1 - t;
    return true;
  });
}

export function spawnBloodRitual(scene, x, z, radius) {
  const ring = new THREE.RingGeometry(radius * 0.85, radius, 48);
  const m = new THREE.MeshBasicMaterial({ color: 0xcc2266, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const r = new THREE.Mesh(ring, m);
  r.rotation.x = -Math.PI / 2;
  r.position.set(x, 0.05, z);
  scene.add(r);
  animate(1200, (t) => {
    if (t >= 1) { scene.remove(r); ring.dispose(); m.dispose(); return false; }
    m.opacity = 0.85 * (0.5 + 0.5 * Math.sin(t * 12)) * (1 - t);
    return true;
  });
}

// =====================================================================
// 👻 OMBRE
// =====================================================================
export function spawnShadowZone(scene, x, z, radius, duration = 1500) {
  const ring = new THREE.RingGeometry(radius * 0.5, radius, 32);
  const m = new THREE.MeshBasicMaterial({ color: 0x222244, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const r = new THREE.Mesh(ring, m);
  r.rotation.x = -Math.PI / 2;
  r.position.set(x, 0.05, z);
  scene.add(r);
  // Mains qui sortent
  const hands = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = x + Math.cos(a) * radius * 0.6, pz = z + Math.sin(a) * radius * 0.6;
    const g = new THREE.BoxGeometry(0.2, 0.6, 0.2);
    const hm = new THREE.MeshBasicMaterial({ color: 0x111122 });
    const h = new THREE.Mesh(g, hm);
    h.position.set(px, -0.6, pz);
    scene.add(h);
    hands.push({ h, g, hm });
  }
  animate(duration, (t) => {
    if (t >= 1) {
      scene.remove(r); ring.dispose(); m.dispose();
      for (const x of hands) { scene.remove(x.h); x.g.dispose(); x.hm.dispose(); }
      return false;
    }
    m.opacity = 0.7 * (1 - t);
    for (const x of hands) {
      const h = x.h;
      h.position.y = -0.6 + Math.sin(t * Math.PI) * 0.8;
      h.rotation.y += 0.05;
    }
    return true;
  });
}

// =====================================================================
// 🛡️ GARDIEN
// =====================================================================
export function spawnShield(target, duration = 5000) {
  const g = new THREE.SphereGeometry(1.2, 18, 18);
  const m = new THREE.MeshBasicMaterial({ color: 0xffff66, transparent: true, opacity: 0.35, wireframe: true });
  const bubble = new THREE.Mesh(g, m);
  target.add(bubble);
  animate(duration, (t) => {
    if (t >= 1) { target.remove(bubble); g.dispose(); m.dispose(); return false; }
    bubble.rotation.y += 0.02;
    bubble.rotation.x += 0.01;
    m.opacity = 0.35 * (0.7 + 0.3 * Math.sin(t * 30));
    return true;
  });
}

export function spawnTaunt(target) {
  const g = new THREE.RingGeometry(0.3, 0.5, 24);
  const m = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const r = new THREE.Mesh(g, m);
  r.rotation.x = -Math.PI / 2;
  r.position.y = 0.05;
  target.add(r);
  animate(900, (t) => {
    if (t >= 1) { target.remove(r); g.dispose(); m.dispose(); return false; }
    const s = 1 + t * 8; r.scale.set(s, s, s);
    m.opacity = 0.9 * (1 - t);
    return true;
  });
}

// =====================================================================
// 😡 BERSERK
// =====================================================================
export function spawnRageAura(target, duration = 8000) {
  const g = new THREE.SphereGeometry(1.0, 16, 16);
  const m = new THREE.MeshBasicMaterial({ color: 0xff3300, transparent: true, opacity: 0.4, wireframe: true });
  const aura = new THREE.Mesh(g, m);
  target.add(aura);
  animate(duration, (t) => {
    if (t >= 1) { target.remove(aura); g.dispose(); m.dispose(); return false; }
    const pulse = 1 + 0.1 * Math.sin(t * 30);
    aura.scale.set(pulse, pulse, pulse);
    m.opacity = 0.4 * (1 - t * 0.5);
    return true;
  });
}

export function spawnSmash(scene, x, z, radius) {
  spawnSeismicWave(scene, x, z, radius);
  // Cracks rouges
  const cracks = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const len = radius * (0.7 + Math.random() * 0.5);
    const pts = [
      new THREE.Vector3(x, 0.05, z),
      new THREE.Vector3(x + Math.cos(a) * len, 0.05, z + Math.sin(a) * len),
    ];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.LineBasicMaterial({ color: 0xff3300, transparent: true, opacity: 1 });
    const line = new THREE.Line(g, m);
    scene.add(line);
    cracks.push({ line, g, m });
  }
  animate(700, (t) => {
    if (t >= 1) { for (const c of cracks) { scene.remove(c.line); c.g.dispose(); c.m.dispose(); } return false; }
    for (const c of cracks) c.m.opacity = 1 - t;
    return true;
  });
}

// =====================================================================
// ULTIMES (effets globaux)
// =====================================================================
export function triggerCataclysm(scene, x, z, radius) {
  // Lava geysers
  for (let i = 0; i < 6; i++) {
    setTimeout(() => spawnLavaGeyser(scene, x + (Math.random() - 0.5) * radius * 1.4, z + (Math.random() - 0.5) * radius * 1.4), i * 100);
  }
  spawnExplosion(scene, x, z, radius);
}

function spawnLavaGeyser(scene, x, z) {
  const grp = new THREE.Group();
  const parts = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.SphereGeometry(0.15, 6, 6);
    const m = new THREE.MeshBasicMaterial({ color: 0xff6622 });
    const p = new THREE.Mesh(g, m);
    p.position.set(0, 0, 0);
    grp.add(p);
    parts.push({ p, g, m, vy: 4 + Math.random() * 4, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2 });
  }
  grp.position.set(x, 0, z);
  scene.add(grp);
  animate(1100, (t) => {
    if (t >= 1) { scene.remove(grp); for (const p of parts) { p.g.dispose(); p.m.dispose(); } return false; }
    for (const p of parts) {
      p.p.position.y += p.vy * 0.04;
      p.p.position.x += p.vx * 0.04;
      p.p.position.z += p.vz * 0.04;
      p.vy -= 0.25;
      p.m.opacity = Math.max(0, 1 - t);
      p.m.transparent = true;
    }
    return true;
  });
}

export function triggerChronos(scene, target) {
  // Anneau désaturé qui pulse
  const g = new THREE.RingGeometry(2, 6, 48);
  const m = new THREE.MeshBasicMaterial({ color: 0xaaeeff, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const r = new THREE.Mesh(g, m);
  r.rotation.x = -Math.PI / 2;
  r.position.set(target.position.x, 0.06, target.position.z);
  scene.add(r);
  animate(1500, (t) => {
    if (t >= 1) { scene.remove(r); g.dispose(); m.dispose(); return false; }
    const s = 1 + t * 1.5; r.scale.set(s, s, s);
    m.opacity = 0.7 * (1 - t);
    return true;
  });
}

export function triggerCosmic(scene, x, z, radius) {
  // Etoiles flottantes
  const stars = [];
  for (let i = 0; i < 20; i++) {
    const g = new THREE.SphereGeometry(0.1, 6, 6);
    const m = new THREE.MeshBasicMaterial({ color: 0xddccff });
    const s = new THREE.Mesh(g, m);
    s.position.set(x + (Math.random() - 0.5) * radius * 2, 1 + Math.random() * 6, z + (Math.random() - 0.5) * radius * 2);
    scene.add(s);
    stars.push({ s, g, m });
  }
  spawnExplosion(scene, x, z, radius);
  animate(1500, (t) => {
    if (t >= 1) { for (const st of stars) { scene.remove(st.s); st.g.dispose(); st.m.dispose(); } return false; }
    for (const st of stars) { st.s.position.y -= 0.01; st.m.opacity = Math.max(0, 1 - t); st.m.transparent = true; }
    return true;
  });
}

export function triggerRealityBreak(scene, x, z, radius) {
  // Faille verticale
  const g = new THREE.PlaneGeometry(radius * 1.5, 8);
  const m = new THREE.MeshBasicMaterial({ color: 0xff44ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const rift = new THREE.Mesh(g, m);
  rift.position.set(x, 4, z);
  scene.add(rift);
  // Fragments flottants
  const frags = [];
  for (let i = 0; i < 15; i++) {
    const fg = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const fm = new THREE.MeshBasicMaterial({ color: 0xcc44cc });
    const f = new THREE.Mesh(fg, fm);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    f.position.set(x + Math.cos(a) * r, Math.random() * 4, z + Math.sin(a) * r);
    scene.add(f);
    frags.push({ f, fg, fm, baseY: f.position.y });
  }
  // Flash
  setTimeout(() => spawnHitFlash(scene, x, 2, z, 0xffffff), 1200);
  animate(1500, (t) => {
    if (t >= 1) {
      scene.remove(rift); g.dispose(); m.dispose();
      for (const f of frags) { scene.remove(f.f); f.fg.dispose(); f.fm.dispose(); }
      return false;
    }
    rift.rotation.y = t * 6;
    m.opacity = 0.85 * (1 - t * 0.6);
    for (const f of frags) {
      f.f.rotation.y += 0.08;
      f.f.rotation.x += 0.05;
      // Aspirés vers le centre
      f.f.position.x += (x - f.f.position.x) * 0.04;
      f.f.position.z += (z - f.f.position.z) * 0.04;
    }
    return true;
  });
}

// =====================================================================
// Utility : animator
// =====================================================================
function animate(durationMs, fn) {
  const t0 = performance.now();
  const step = () => {
    const t = (performance.now() - t0) / durationMs;
    if (fn(Math.min(1, t)) === false) return;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
