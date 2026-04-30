// Construit la map : sol vert, arbres procéduraux, structures, marqueurs shops
// Tous les meshes sont retournés dans un Group pour pouvoir les attacher à la scène

import * as THREE from 'three';
import { MAP_SIZE } from '../../../shared/constants.js';

// PRNG seedé pour avoir un monde reproductible entre les sessions
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWorld() {
  const root = new THREE.Group();
  root.name = 'world';
  const rng = mulberry32(1337);

  // Sol : plane avec un peu de relief en modifiant les vertices
  const groundGeo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE, 64, 64);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    // Quelques collines basses
    const h = Math.sin(x * 0.05) * Math.cos(y * 0.05) * 0.6 + (rng() - 0.5) * 0.2;
    pos.setZ(i, h);
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x4ea64e, roughness: 1 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Arbres
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4a26, roughness: 1 });
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x2d8a3a, roughness: 1 });
  for (let i = 0; i < 18; i++) {
    const tx = (rng() - 0.5) * (MAP_SIZE - 10);
    const tz = (rng() - 0.5) * (MAP_SIZE - 10);
    const tree = makeTree(trunkMat, leavesMat, rng);
    tree.position.set(tx, 0, tz);
    root.add(tree);
  }

  // Tour cylindrique en pierre (cubes empilés)
  const tower = makeTower();
  tower.position.set(-30, 0, 20);
  root.add(tower);

  // Cabane carrée
  const cabin = makeCabin();
  cabin.position.set(35, 0, -15);
  cabin.rotation.y = -0.3;
  root.add(cabin);

  // Marqueurs des shops (simples cubes lumineux pour l'instant)
  const shopCoins = makeShopMarker(0xffaa00, 'SHOP PIECES');
  shopCoins.position.set(-15, 0, -25);
  root.add(shopCoins);

  const shopKills = makeShopMarker(0xff3344, 'SHOP KILLS');
  shopKills.position.set(20, 0, 30);
  root.add(shopKills);

  return root;
}

function makeTree(trunkMat, leavesMat, rng) {
  const tree = new THREE.Group();
  const trunkH = 1.5 + rng() * 1.0;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, trunkH, 8), trunkMat);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  tree.add(trunk);

  // Feuillage : empilement de cônes/sphères pour un look low-poly
  const leafCount = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < leafCount; i++) {
    const r = 0.9 + rng() * 0.6;
    const useCone = rng() > 0.5;
    const geo = useCone
      ? new THREE.ConeGeometry(r, r * 1.6, 8)
      : new THREE.IcosahedronGeometry(r, 0);
    const m = new THREE.Mesh(geo, leavesMat);
    m.position.y = trunkH + 0.4 + i * 0.7;
    m.castShadow = true;
    tree.add(m);
  }
  return tree;
}

function makeTower() {
  const tower = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8e8e8e, roughness: 1 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x6e6e6e, roughness: 1 });
  // Empilement de cubes en cercle pour évoquer une tour
  const levels = 6;
  const radius = 2.2;
  const blocks = 12;
  for (let lv = 0; lv < levels; lv++) {
    for (let b = 0; b < blocks; b++) {
      const ang = (b / blocks) * Math.PI * 2 + (lv % 2) * 0.13;
      const x = Math.cos(ang) * radius;
      const z = Math.sin(ang) * radius;
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.5), b % 2 ? stoneMat : stoneDark);
      cube.position.set(x, 0.45 + lv * 0.9, z);
      cube.lookAt(0, cube.position.y, 0);
      cube.castShadow = true;
      cube.receiveShadow = true;
      tower.add(cube);
    }
  }
  // Toit conique
  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius + 0.5, 1.5, 12), new THREE.MeshStandardMaterial({ color: 0x7a2222 }));
  roof.position.y = levels * 0.9 + 0.7;
  roof.castShadow = true;
  tower.add(roof);
  return tower;
}

function makeCabin() {
  const cabin = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 1 });
  // Corps : box
  const body = new THREE.Mesh(new THREE.BoxGeometry(4, 2.5, 4), woodMat);
  body.position.y = 1.25;
  body.castShadow = true; body.receiveShadow = true;
  cabin.add(body);
  // Toit triangulaire (prisme via cone à 4 segments)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.5, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.5 + 0.75;
  roof.castShadow = true;
  cabin.add(roof);
  return cabin;
}

function makeShopMarker(color, label) {
  const group = new THREE.Group();
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 1.5),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 }),
  );
  cube.position.y = 0.75;
  group.add(cube);

  // Texte flottant en sprite
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.set(3, 0.7, 1);
  sprite.position.y = 2.4;
  group.add(sprite);
  return group;
}
