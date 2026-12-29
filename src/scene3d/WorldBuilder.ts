import * as THREE from 'three';
import type { WorldMood } from '../core/types';

export interface WorldHandles {
  root: THREE.Group;
  walkableMeshes: THREE.Object3D[];
  update: (elapsed: number, dt: number) => void;
  setMood: (mood: WorldMood) => void;
  triggerRewritePulse: () => void;
  triggerMindPulse: () => void;
}

function createInkScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#e9dec7');
  grad.addColorStop(0.6, '#d7c6a5');
  grad.addColorStop(1, '#baa682');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle ink mountains
  ctx.fillStyle = 'rgba(34, 42, 54, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.quadraticCurveTo(120, 210, 250, 290);
  ctx.quadraticCurveTo(380, 170, 512, 280);
  ctx.lineTo(512, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(20, 26, 36, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 410);
  ctx.quadraticCurveTo(160, 280, 310, 370);
  ctx.quadraticCurveTo(430, 300, 512, 390);
  ctx.lineTo(512, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  // Golden moon & plum branches
  ctx.fillStyle = 'rgba(220, 178, 98, 0.55)';
  ctx.beginPath();
  ctx.arc(380, 120, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(55, 36, 26, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, 220);
  ctx.quadraticCurveTo(140, 180, 220, 120);
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(196, 72, 92, 0.75)';
    ctx.beginPath();
    ctx.arc(80 + i * 10 + Math.sin(i * 2.1) * 14, 195 - i * 5 + Math.cos(i) * 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Border frame lines
  ctx.strokeStyle = 'rgba(130, 92, 46, 0.65)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 492);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#252b38';
  ctx.fillRect(0, 0, 512, 512);

  const size = 64;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      const shade = 34 + ((x * 7 + y * 13) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 14})`;
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      ctx.strokeStyle = 'rgba(180, 165, 138, 0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowSprite(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPavilionWorld(scene: THREE.Scene): WorldHandles {
  const root = new THREE.Group();
  const walkableMeshes: THREE.Object3D[] = [];

  // Fog & Sky Backdrop
  const fog = new THREE.FogExp2('#0e1526', 0.024);
  scene.fog = fog;
  scene.background = new THREE.Color('#090e1c');

  // Lighting (balanced moonlit rim + warm lantern ambiance + soft character face fill)
  const hemiLight = new THREE.HemisphereLight('#90b6e8', '#222130', 1.12);
  root.add(hemiLight);

  const moonLight = new THREE.DirectionalLight('#c4dcff', 1.35);
  moonLight.position.set(-14, 20, -18);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 55;
  moonLight.shadow.camera.left = -16;
  moonLight.shadow.camera.right = 16;
  moonLight.shadow.camera.top = 16;
  moonLight.shadow.camera.bottom = -16;
  moonLight.shadow.bias = -0.001;
  root.add(moonLight);

  const frontSoftFill = new THREE.DirectionalLight('#ffd8ad', 0.55);
  frontSoftFill.position.set(4, 7, 12);
  root.add(frontSoftFill);

  const warmFill = new THREE.PointLight('#ffb96a', 2.6, 24, 1.45);
  warmFill.position.set(0, 4.1, -1.6);
  root.add(warmFill);

  // Full Moon & Halo
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 24, 24),
    new THREE.MeshBasicMaterial({ color: '#fff3d6' })
  );
  moonMesh.position.set(-15, 16, -34);
  root.add(moonMesh);

  const moonHalo = new THREE.Mesh(
    new THREE.RingGeometry(3.25, 6.2, 32),
    new THREE.MeshBasicMaterial({
      color: '#9ec5ff',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  moonHalo.position.copy(moonMesh.position);
  moonHalo.lookAt(0, 2, 0);
  root.add(moonHalo);

  // Distant Ink Mountain Silhouettes
  const mountainMat = new THREE.MeshBasicMaterial({
    color: '#11192c',
    transparent: true,
    opacity: 0.88,
  });
  const mountainCoords: [number, number, number, number][] = [
    [-22, 2.5, -28, 12],
    [-6, 3.6, -32, 15],
    [13, 3.0, -30, 14],
    [26, 2.2, -24, 11],
    [-28, 1.8, -12, 10],
    [28, 2.0, -8, 11],
  ];
  for (const [x, y, z, r] of mountainCoords) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.95, 7), mountainMat);
    m.position.set(x, y, z);
    root.add(m);
  }

  // Animated Lotus Pond Water
  const waterGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#0e1d30',
    emissive: '#081322',
    roughness: 0.18,
    metalness: 0.72,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = -0.42;
  root.add(water);

  // Lotus Pads & Glowing Blossoms on the Pond
  const padMat = new THREE.MeshStandardMaterial({ color: '#1d4d3e', roughness: 0.75 });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: '#f7b2c4',
    emissive: '#6e2a3c',
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const lotusPositions: [number, number][] = [
    [-8.8, 3.2], [-9.4, -1.5], [-7.8, 6.2], [8.5, 2.6],
    [9.3, -2.2], [7.6, 5.8], [-3.2, 7.6], [3.8, 7.1],
    [-6.5, -8.5], [5.8, -8.8], [0.2, -9.6], [10.4, 0.5],
  ];
  const lotusNodes: THREE.Group[] = [];
  for (const [lx, lz] of lotusPositions) {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 14), padMat);
    g.add(pad);
    const flower = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 6), lotusMat);
    flower.position.y = 0.14;
    flower.rotation.x = Math.PI;
    g.add(flower);
    g.position.set(lx, -0.37, lz);
    root.add(g);
    lotusNodes.push(g);
  }

  // Main Stone Pavilion Terrace (Walkable)
  const tileTex = createStoneTileTexture();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    roughness: 0.68,
    metalness: 0.12,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: '#9aa0aa',
    roughness: 0.62,
    metalness: 0.08,
  });

  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.6, 12.6), stoneMat);
  mainDeck.position.set(0, -0.3, -1.2);
  mainDeck.receiveShadow = true;
  root.add(mainDeck);
  walkableMeshes.push(mainDeck);

  // Inner Raised Pavilion Stage around Main Table & Xiao
  const innerStage = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 7.2), trimStoneMat);
  innerStage.position.set(0, 0.01, -2.5);
  innerStage.receiveShadow = true;
  root.add(innerStage);

  // Decorative Carpet Runner on Stage
  const carpetMat = new THREE.MeshStandardMaterial({
    color: '#5a1d26',
    roughness: 0.85,
  });
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.03, 4.4), carpetMat);
  carpet.position.set(0.3, 0.09, -2.4);
  carpet.receiveShadow = true;
  root.add(carpet);

  // South Entry Stone Bridge (Walkable)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 5.2), stoneMat);
  bridge.position.set(0, -0.24, 7.2);
  bridge.receiveShadow = true;
  root.add(bridge);
  walkableMeshes.push(bridge);

  // Balustrade Posts & Railings around Terrace
  const buildRailSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.12), trimStoneMat);
    rail.position.set((x1 + x2) / 2, 0.68, (z1 + z2) / 2);
    rail.rotation.y = -Math.atan2(dz, dx);
    root.add(rail);

    const lowRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, 0.08), trimStoneMat);
    lowRail.position.set((x1 + x2) / 2, 0.25, (z1 + z2) / 2);
    lowRail.rotation.y = -Math.atan2(dz, dx);
    root.add(lowRail);
  };

  const postCoords: [number, number][] = [
    [-7.0, -7.3], [-3.5, -7.3], [0, -7.3], [3.5, -7.3], [7.0, -7.3],
    [-7.0, -3.5], [-7.0, 0.5], [-7.0, 4.9],
    [7.0, -3.5], [7.0, 0.5], [7.0, 4.9],
    [-7.0, 4.9], [-2.1, 4.9], [2.1, 4.9], [7.0, 4.9],
    [-1.85, 7.2], [-1.85, 9.5], [1.85, 7.2], [1.85, 9.5],
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, 0.24), trimStoneMat);
    post.position.set(px, 0.45, pz);
    post.castShadow = true;
    root.add(post);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), trimStoneMat);
    finial.position.set(px, 0.98, pz);
    root.add(finial);
  }
  buildRailSegment(-7.0, -7.3, 7.0, -7.3);
  buildRailSegment(-7.0, -7.3, -7.0, 4.9);
  buildRailSegment(7.0, -7.3, 7.0, 4.9);
  buildRailSegment(-7.0, 4.9, -2.1, 4.9);
  buildRailSegment(2.1, 4.9, 7.0, 4.9);
  buildRailSegment(-1.85, 4.9, -1.85, 9.5);
  buildRailSegment(1.85, 4.9, 1.85, 9.5);

  // Pavilion Pillars, Beams & Double-Eave Upturned Roof
  const redWoodMat = new THREE.MeshStandardMaterial({
    color: '#6d1d22',
    roughness: 0.48,
    metalness: 0.14,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#d9b164',
    roughness: 0.35,
    metalness: 0.65,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    color: '#1b2434',
    roughness: 0.45,
    metalness: 0.35,
  });

  const pillarCoords: [number, number][] = [
    [-4.1, -5.9],
    [4.1, -5.9],
    [-4.1, 0.9],
    [4.1, 0.9],
  ];

  const lanterns: { group: THREE.Group; light: THREE.PointLight; phase: number; baseX: number }[] = [];

  for (let i = 0; i < pillarCoords.length; i++) {
    const [px, pz] = pillarCoords[i];
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.28, 12), trimStoneMat);
    base.position.set(px, 0.15, pz);
    root.add(base);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 4.6, 14), redWoodMat);
    pillar.position.set(px, 2.55, pz);
    pillar.castShadow = true;
    root.add(pillar);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 16), goldTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(px, 4.5, pz);
    root.add(collar);

    // Hanging Red Palace Lantern beside each pillar
    const lanternGroup = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), goldTrimMat);
    cord.position.y = -0.3;
    lanternGroup.add(cord);

    const lanternBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#ff9457',
        emissive: '#ff6b2b',
        emissiveIntensity: 1.45,
        roughness: 0.35,
      })
    );
    lanternBody.scale.set(1, 1.28, 1);
    lanternBody.position.y = -0.74;
    lanternGroup.add(lanternBody);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.08, 10), goldTrimMat);
    capTop.position.y = -0.42;
    lanternGroup.add(capTop);

    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.08, 10), goldTrimMat);
    capBot.position.y = -1.07;
    lanternGroup.add(capBot);

    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.35, 6), redWoodMat);
    tassel.position.y = -1.28;
    lanternGroup.add(tassel);

    const lLight = new THREE.PointLight('#ff964f', 1.45, 10, 1.8);
    lLight.position.y = -0.75;
    lanternGroup.add(lLight);

    const offsetX = px > 0 ? px - 0.55 : px + 0.55;
    const offsetZ = pz > -2 ? pz + 0.4 : pz - 0.4;
    lanternGroup.position.set(offsetX, 4.72, offsetZ);
    root.add(lanternGroup);
    lanterns.push({ group: lanternGroup, light: lLight, phase: i * 1.4, baseX: offsetX });
  }

  // Horizontal Beams
  const beamFB1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.32, 0.32), redWoodMat);
  beamFB1.position.set(0, 4.78, -5.9);
  root.add(beamFB1);
  const beamFB2 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.32, 0.32), redWoodMat);
  beamFB2.position.set(0, 4.78, 0.9);
  root.add(beamFB2);
  const beamLR1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 7.2), redWoodMat);
  beamLR1.position.set(-4.1, 4.78, -2.5);
  root.add(beamLR1);
  const beamLR2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 7.2), redWoodMat);
  beamLR2.position.set(4.1, 4.78, -2.5);
  root.add(beamLR2);

  // Double-tier Pavilion Roof
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 1.65, 4), roofTileMat);
  lowerRoof.position.set(0, 5.72, -2.5);
  lowerRoof.rotation.y = Math.PI / 4;
  lowerRoof.scale.set(1.06, 1, 0.92);
  root.add(lowerRoof);

  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.75, 4), roofTileMat);
  upperRoof.position.set(0, 7.05, -2.5);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.scale.set(1.04, 1, 0.92);
  root.add(upperRoof);

  const roofFinial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), goldTrimMat);
  roofFinial.position.set(0, 8.0, -2.5);
  root.add(roofFinial);

  // Main Banquet Table & Props (for Winepot clue + Lin Wanrou)
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#3b2019', roughness: 0.42, metalness: 0.12 });
  const mainTable = new THREE.Group();
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.35), darkWoodMat);
  tableTop.position.y = 0.86;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  mainTable.add(tableTop);

  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.02, 0.72),
    new THREE.MeshStandardMaterial({ color: '#8f2634', roughness: 0.8 })
  );
  runner.position.y = 0.93;
  mainTable.add(runner);

  for (const [lx, lz] of [[-1.02, -0.52], [1.02, -0.52], [-1.02, 0.52], [1.02, 0.52]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.84, 0.11), darkWoodMat);
    leg.position.set(lx, 0.42, lz);
    mainTable.add(leg);
  }
  // Small porcelain tea cups on banquet table
  const cupMat = new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.25, metalness: 0.1 });
  for (const [cx, cz] of [[-0.55, 0.16], [0.55, -0.18], [-0.12, -0.25]]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.11, 10), cupMat);
    cup.position.set(cx, 0.98, cz);
    mainTable.add(cup);
  }
  mainTable.position.set(1.35, 0.08, -1.65);
  root.add(mainTable);

  // West Small Stone Side Table (for Ledger clue)
  const westTable = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.84, 8), darkWoodMat);
  westTable.position.set(-3.55, 0.46, -4.85);
  westTable.castShadow = true;
  root.add(westTable);

  // East Corridor Stone Bench (for Pouch clue)
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 0.65), trimStoneMat);
  benchSeat.position.set(5.05, 0.55, 1.85);
  benchSeat.castShadow = true;
  root.add(benchSeat);
  for (const bx of [4.35, 5.75]) {
    const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.48), trimStoneMat);
    bLeg.position.set(bx, 0.26, 1.85);
    root.add(bLeg);
  }

  // Painted Folding Screen (屏风, hiding Secret Letter clue behind it)
  const screenTex = createInkScreenTexture();
  const screenMat = new THREE.MeshStandardMaterial({ map: screenTex, roughness: 0.65 });
  const screenGroup = new THREE.Group();
  for (let p = -1; p <= 1; p++) {
    const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.25, 0.07), darkWoodMat);
    const panelArt = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.05), screenMat);
    panelArt.position.z = 0.04;
    const panelArtBack = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.05), screenMat);
    panelArtBack.position.z = -0.04;
    panelArtBack.rotation.y = Math.PI;
    const leaf = new THREE.Group();
    leaf.add(panelFrame, panelArt, panelArtBack);
    leaf.position.set(p * 0.9, 1.16, Math.abs(p) * 0.22);
    leaf.rotation.y = p * -0.32;
    screenGroup.add(leaf);
  }
  screenGroup.position.set(-3.65, 0, 1.85);
  screenGroup.rotation.y = 0.68;
  root.add(screenGroup);

  // West Moon Gate (月洞门) near Lu Chenzhou
  const wallMat = new THREE.MeshStandardMaterial({ color: '#d8d2c7', roughness: 0.82 });
  const moonGate = new THREE.Group();
  const gateRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.32, 10, 28), wallMat);
  gateRing.position.y = 1.95;
  moonGate.add(gateRing);
  const leftButtress = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.46), wallMat);
  leftButtress.position.set(-2.05, 1.8, 0);
  const rightButtress = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.46), wallMat);
  rightButtress.position.set(2.05, 1.8, 0);
  const capWall = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.28, 0.72), roofTileMat);
  capWall.position.set(0, 3.75, 0);
  moonGate.add(leftButtress, rightButtress, capWall);
  moonGate.position.set(-6.45, 0, -2.55);
  moonGate.rotation.y = Math.PI / 2;
  root.add(moonGate);

  // Stylized Red Plum Tree (红梅树) beside Moon Gate & East Terrace
  const buildPlumTree = (x: number, z: number, scale: number) => {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#2b1e1b', roughness: 0.9 });
    const blossomMat = new THREE.MeshStandardMaterial({
      color: '#e66c88',
      emissive: '#6e1e34',
      emissiveIntensity: 0.35,
      roughness: 0.6,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 2.8, 7), trunkMat);
    trunk.position.y = 1.3;
    trunk.rotation.z = 0.18;
    tree.add(trunk);

    const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 1.8, 6), trunkMat);
    branch1.position.set(-0.55, 2.6, 0.25);
    branch1.rotation.z = 0.72;
    tree.add(branch1);

    const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 1.6, 6), trunkMat);
    branch2.position.set(0.5, 2.75, -0.2);
    branch2.rotation.z = -0.68;
    tree.add(branch2);

    const puffs: [number, number, number, number][] = [
      [-1.0, 3.2, 0.35, 0.72],
      [-0.3, 3.55, 0.1, 0.85],
      [0.85, 3.35, -0.25, 0.78],
      [0.2, 3.1, 0.6, 0.65],
      [-0.65, 2.7, -0.45, 0.58],
    ];
    for (const [bx, by, bz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), blossomMat);
      puff.position.set(bx, by, bz);
      tree.add(puff);
    }
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    root.add(tree);
  };
  buildPlumTree(-5.9, 2.6, 1.05);
  buildPlumTree(6.0, -4.4, 1.15);

  // Stone Lantern beside the Bridge (where Lingxi Jade sits)
  const stoneLantern = new THREE.Group();
  const slBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.25, 6), trimStoneMat);
  slBase.position.y = 0.12;
  const slPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.7, 6), trimStoneMat);
  slPost.position.y = 0.58;
  const slGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.28, 0.24),
    new THREE.MeshBasicMaterial({ color: '#ffe5a8' })
  );
  slGlow.position.y = 1.05;
  const slCap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 6), trimStoneMat);
  slCap.position.y = 1.32;
  stoneLantern.add(slBase, slPost, slGlow, slCap);
  stoneLantern.position.set(-1.3, 0, 4.45);
  root.add(stoneLantern);

  // Drifting Petal Particles (soft circular glowing sprite)
  const petalSprite = createSoftGlowSprite('rgba(255,215,226,1)', 'rgba(255,155,185,0.65)');
  const starSprite = createSoftGlowSprite('rgba(255,255,255,1)', 'rgba(180,215,255,0.55)');

  const petalCount = 130;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalSpeeds = new Float32Array(petalCount);
  for (let i = 0; i < petalCount; i++) {
    petalPositions[i * 3] = (Math.random() - 0.5) * 22;
    petalPositions[i * 3 + 1] = Math.random() * 9 + 0.5;
    petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    petalSpeeds[i] = 0.35 + Math.random() * 0.55;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = new THREE.PointsMaterial({
    color: '#ffb7c5',
    map: petalSprite,
    size: 0.22,
    transparent: true,
    opacity: 0.88,
    alphaTest: 0.04,
    depthWrite: false,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  root.add(petals);

  // Starfield (soft glowing circular stars)
  const starCount = 240;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 42 + Math.random() * 14;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: '#e6f1ff',
      map: starSprite,
      size: 0.55,
      transparent: true,
      opacity: 0.82,
      alphaTest: 0.02,
      depthWrite: false,
    })
  );
  root.add(stars);

  // Shockwave Ring for Rewrite & Mind-Read Epiphany
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: '#f2cf8d',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.35, 48), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.set(0, 0.2, -1.5);
  root.add(pulseRing);

  let pulseProgress = 1;

  // Mood Palette Targets
  const moodConfigs: Record<
    WorldMood,
    { fog: string; moon: string; warm: string; warmIntensity: number; petalColor: string }
  > = {
    moonlit: {
      fog: '#0e1526',
      moon: '#b9d4ff',
      warm: '#ffb96a',
      warmIntensity: 2.3,
      petalColor: '#ffb7c5',
    },
    tense: {
      fog: '#141122',
      moon: '#a3b5f0',
      warm: '#ff8a4c',
      warmIntensity: 2.7,
      petalColor: '#f8a5b8',
    },
    exposed: {
      fog: '#1e101c',
      moon: '#d8b4fe',
      warm: '#ff6454',
      warmIntensity: 3.1,
      petalColor: '#fca5a5',
    },
    triumph: {
      fog: '#161b29',
      moon: '#fde68a',
      warm: '#ffd178',
      warmIntensity: 3.3,
      petalColor: '#fde68a',
    },
    eclipse: {
      fog: '#190c14',
      moon: '#f87171',
      warm: '#dc2626',
      warmIntensity: 2.0,
      petalColor: '#ef4444',
    },
  };

  let targetMood: WorldMood = 'moonlit';
  const tmpColorFog = new THREE.Color();
  const tmpColorMoon = new THREE.Color();
  const tmpColorWarm = new THREE.Color();
  const tmpColorPetal = new THREE.Color();

  scene.add(root);

  return {
    root,
    walkableMeshes,
    setMood(mood: WorldMood) {
      targetMood = mood;
    },
    triggerRewritePulse() {
      pulseRingMat.color.set('#f5d08a');
      pulseProgress = 0;
    },
    triggerMindPulse() {
      pulseRingMat.color.set('#67e8f9');
      pulseProgress = 0;
    },
    update(elapsed: number, dt: number) {
      // Sway lanterns gently & flicker candlelight
      for (const l of lanterns) {
        l.group.rotation.z = Math.sin(elapsed * 1.3 + l.phase) * 0.055;
        l.group.rotation.x = Math.cos(elapsed * 1.1 + l.phase) * 0.035;
        l.light.intensity = 1.35 + Math.sin(elapsed * 5.2 + l.phase) * 0.14;
      }

      // Gentle lotus bobbing
      for (let i = 0; i < lotusNodes.length; i++) {
        lotusNodes[i].position.y = -0.37 + Math.sin(elapsed * 1.1 + i) * 0.025;
      }

      // Drifting petals
      const posAttr = petalGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        let px = posAttr.getX(i) + Math.sin(elapsed * 0.8 + i) * dt * 0.38;
        let py = posAttr.getY(i) - petalSpeeds[i] * dt * 0.72;
        let pz = posAttr.getZ(i) + Math.cos(elapsed * 0.6 + i) * dt * 0.25;
        if (py < 0.05) {
          py = 8.5 + Math.random() * 2;
          px = (Math.random() - 0.5) * 20;
          pz = (Math.random() - 0.5) * 18;
        }
        posAttr.setXYZ(i, px, py, pz);
      }
      posAttr.needsUpdate = true;

      // Pulse Ring expansion
      if (pulseProgress < 1) {
        pulseProgress = Math.min(1, pulseProgress + dt * 0.82);
        const s = 1 + pulseProgress * 12;
        pulseRing.scale.set(s, s, 1);
        pulseRingMat.opacity = (1 - pulseProgress) * 0.78;
      } else {
        pulseRingMat.opacity = 0;
      }

      // Smooth Mood Lighting Lerp
      const cfg = moodConfigs[targetMood];
      tmpColorFog.set(cfg.fog);
      tmpColorMoon.set(cfg.moon);
      tmpColorWarm.set(cfg.warm);
      tmpColorPetal.set(cfg.petalColor);
      fog.color.lerp(tmpColorFog, dt * 1.8);
      moonLight.color.lerp(tmpColorMoon, dt * 1.8);
      warmFill.color.lerp(tmpColorWarm, dt * 1.8);
      warmFill.intensity += (cfg.warmIntensity - warmFill.intensity) * dt * 1.8;
      petalMat.color.lerp(tmpColorPetal, dt * 1.8);
    },
  };
}
