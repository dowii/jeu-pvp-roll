// Personnage low-poly construit en code Three.js (pas d'asset externe)
// - Tête : sphère
// - Torse : capsule (fallback box si non dispo)
// - Bras (x2) : cylindres avec léger pivot pour balancement
// - Jambes (x2) : cylindres avec balancement
//
// Le mesh est un Group ; on l'utilise pour le joueur local ET les autres joueurs.

import * as THREE from 'three';

// Convertit une string (sessionId / pseudo) en couleur stable
function hashColor(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  // HSL stable, saturation/luminosité raisonnables
  const hue = ((h % 360) + 360) % 360;
  return new THREE.Color(`hsl(${hue}, 60%, 55%)`);
}

export function createPlayerMesh({ pseudo = 'Joueur', seed = 'x' } = {}) {
  const group = new THREE.Group();
  group.name = 'player_' + seed;

  const bodyColor = hashColor(seed);
  const skinColor = new THREE.Color('#ffd6a5');
  const limbMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.85 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: bodyColor.clone().offsetHSL(0, 0, -0.1), roughness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.7 });

  // Hauteurs (le pivot du group sera aux pieds, y=0)
  const legHeight = 0.9;
  const torsoHeight = 1.0;
  const armHeight = 0.9;
  const headRadius = 0.32;

  // Torse
  const torsoGeo = new THREE.CapsuleGeometry(0.36, torsoHeight - 0.4, 4, 8);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = legHeight + torsoHeight / 2;
  torso.castShadow = true;
  group.add(torso);

  // Tête
  const headGeo = new THREE.SphereGeometry(headRadius, 16, 12);
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = legHeight + torsoHeight + headRadius * 0.85;
  head.castShadow = true;
  group.add(head);

  // Yeux (deux petits cubes noirs pour orientation visuelle)
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const eyeGeo = new THREE.BoxGeometry(0.06, 0.06, 0.04);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.1, 0, headRadius * 0.95);
  eyeR.position.set(0.1, 0, headRadius * 0.95);
  head.add(eyeL); head.add(eyeR);

  // Bras gauche / droit : on attache à un pivot en haut du torse pour que la rotation produise un balancement
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.45, legHeight + torsoHeight - 0.05, 0);
    const armGeo = new THREE.CylinderGeometry(0.1, 0.1, armHeight, 8);
    const arm = new THREE.Mesh(armGeo, limbMat);
    arm.position.y = -armHeight / 2;
    arm.castShadow = true;
    pivot.add(arm);
    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  group.add(leftArm); group.add(rightArm);

  // Jambes gauche / droite avec pivot à la hanche
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, legHeight, 0);
    const legGeo = new THREE.CylinderGeometry(0.13, 0.13, legHeight, 8);
    const leg = new THREE.Mesh(legGeo, limbMat);
    leg.position.y = -legHeight / 2;
    leg.castShadow = true;
    pivot.add(leg);
    return pivot;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  group.add(leftLeg); group.add(rightLeg);

  // Étiquette pseudo flottante (sprite texte)
  const label = makeNameLabel(pseudo);
  label.position.y = legHeight + torsoHeight + headRadius * 2 + 0.3;
  group.add(label);

  // Stockage des références utiles pour l'animation
  group.userData = {
    pseudo,
    bones: { leftArm, rightArm, leftLeg, rightLeg, head, torso, label },
    // Phase d'animation de marche
    walkPhase: 0,
    // Vitesse interpolée pour interpolation des autres joueurs
    targetPos: new THREE.Vector3(),
    targetYaw: 0,
  };

  return group;
}

// Petit sprite de texte pour afficher le pseudo au-dessus du joueur
function makeNameLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#fff';
  ctx.fillText(text.slice(0, 16), 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2, 0.5, 1);
  return sprite;
}

// Animation procédurale de marche : on fait osciller bras et jambes selon la vitesse
export function animatePlayer(group, speed, dt) {
  const ud = group.userData;
  if (!ud || !ud.bones) return;
  const moving = speed > 0.05;
  if (moving) {
    ud.walkPhase += dt * (6 + speed * 0.6);
  } else {
    // Reviens doucement à 0
    ud.walkPhase += dt * 4;
  }
  const swing = moving ? Math.sin(ud.walkPhase) * 0.7 : 0;
  ud.bones.leftArm.rotation.x = swing;
  ud.bones.rightArm.rotation.x = -swing;
  ud.bones.leftLeg.rotation.x = -swing;
  ud.bones.rightLeg.rotation.x = swing;
}
