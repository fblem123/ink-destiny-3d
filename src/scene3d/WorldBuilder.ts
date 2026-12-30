import * as THREE from 'three';
import type { ISceneThemeBuilder, ObstacleCollider, WorldHandles } from '../core/interfaces';
import { sceneThemeRegistry } from '../core/registries';
import type { WorldMood, WorldSceneFlags } from '../core/types';
import {
  createBrocadeCarpetTexture,
  createInkScreenTexture,
  createPetalSprite,
  createPlaqueTexture,
  createSoftGlowSprite,
  createStonePavingTexture,
} from './textures';

/**
 * Builds an authentic curved upturned Chinese pavilion roof tier (飞檐翘角重檐屋顶)
 * using subdivided planar slopes sculpted into graceful concave swoops with upturned corners.
 */
function buildCurvedRoofTier(
  halfW: number,
  halfD: number,
  height: number,
  eaveFlare: number,
  tileMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const tier = new THREE.Group();

  // Four gracefully curved triangular/trapezoidal roof slopes via custom BufferGeometry
  const segU = 10;
  const segV = 8;

  const createSlope = (
    p00: THREE.Vector3,
    p10: THREE.Vector3,
    p01: THREE.Vector3,
    p11: THREE.Vector3
  ) => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = top ridge, 1 = outer eave
      const sag = Math.sin(v * Math.PI) * -0.24 * height; // Classic Song-dynasty concave sweep
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const top = new THREE.Vector3().lerpVectors(p00, p10, u);
        const bot = new THREE.Vector3().lerpVectors(p01, p11, u);
        const pos = new THREE.Vector3().lerpVectors(top, bot, v);
        // Upturned flying eave corners (飞檐翘角) near u=0 and u=1 at the bottom edge
        const cornerDist = Math.abs(u - 0.5) * 2; // 0 center .. 1 corner
        const upturn = Math.pow(cornerDist, 2.4) * Math.pow(v, 2.0) * eaveFlare;
        pos.y += sag + upturn;
        positions.push(pos.x, pos.y, pos.z);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * (segU + 1) + iu;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, tileMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const topHalfW = halfW * 0.22;
  const topHalfD = halfD * 0.14;
  const tFL = new THREE.Vector3(-topHalfW, height, topHalfD);
  const tFR = new THREE.Vector3(topHalfW, height, topHalfD);
  const tBL = new THREE.Vector3(-topHalfW, height, -topHalfD);
  const tBR = new THREE.Vector3(topHalfW, height, -topHalfD);

  const bFL = new THREE.Vector3(-halfW, 0, halfD);
  const bFR = new THREE.Vector3(halfW, 0, halfD);
  const bBL = new THREE.Vector3(-halfW, 0, -halfD);
  const bBR = new THREE.Vector3(halfW, 0, -halfD);

  // Front, Back, Left, Right slopes
  tier.add(
    createSlope(tFL, tFR, bFL, bFR),
    createSlope(tBR, tBL, bBR, bBL),
    createSlope(tBL, tFL, bBL, bFL),
    createSlope(tFR, tBR, bFR, bBR)
  );

  // Top ridge beam with gilded end finials (正脊吻兽)
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(topHalfW * 2.25, 0.16, topHalfD * 2.1 + 0.12), goldMat);
  ridgeBeam.position.set(0, height + 0.05, 0);
  tier.add(ridgeBeam);

  // Four diagonal corner hip ridges (垂脊) + upturned gilded corner tips
  const corners: [THREE.Vector3, THREE.Vector3][] = [
    [tFL, bFL],
    [tFR, bFR],
    [tBL, bBL],
    [tBR, bBR],
  ];
  for (const [topC, botC] of corners) {
    const mid = new THREE.Vector3().lerpVectors(topC, botC, 0.55);
    mid.y -= 0.16 * height;
    const tip = botC.clone();
    tip.y += eaveFlare + 0.04;
    const curve = new THREE.QuadraticBezierCurve3(topC, mid, tip);
    const ridge = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.065, 6, false), goldMat);
    tier.add(ridge);

    const tipOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
    tipOrb.position.copy(tip).add(new THREE.Vector3(0, 0.06, 0));
    tier.add(tipOrb);
  }

  return tier;
}

/** Graceful multi-branch gnarled ink plum tree (古梅) */
function buildGnarledPlumTree(x: number, z: number, scale: number, seed: number): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#271b19', roughness: 0.92, metalness: 0.05 });
  const blossomBrightMat = new THREE.MeshStandardMaterial({
    color: '#f28aa6',
    emissive: '#6e1d36',
    emissiveIntensity: 0.34,
    roughness: 0.58,
  });
  const blossomDeepMat = new THREE.MeshStandardMaterial({
    color: '#d45478',
    emissive: '#541428',
    emissiveIntensity: 0.28,
    roughness: 0.62,
  });
  const budMat = new THREE.MeshStandardMaterial({
    color: '#ffd6e2',
    emissive: '#78263e',
    emissiveIntensity: 0.28,
    roughness: 0.5,
  });

  // Curved main trunk using TubeGeometry
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24 * Math.sin(seed), 1.05, 0.14 * Math.cos(seed)),
    new THREE.Vector3(-0.22 * Math.cos(seed), 2.15, 0.22),
    new THREE.Vector3(0.12, 3.05, -0.1),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.145, 7, false), trunkMat);
  trunk.castShadow = true;
  tree.add(trunk);

  // Expressive sweeping limbs
  const branchDefs = [
    [
      new THREE.Vector3(-0.1, 1.85, 0.12),
      new THREE.Vector3(-0.95, 2.35, 0.45),
      new THREE.Vector3(-1.68, 2.65, 0.28),
    ],
    [
      new THREE.Vector3(0.05, 2.25, 0.05),
      new THREE.Vector3(0.88, 2.75, -0.32),
      new THREE.Vector3(1.55, 2.95, -0.18),
    ],
    [
      new THREE.Vector3(-0.08, 2.55, 0.08),
      new THREE.Vector3(-0.35, 3.25, -0.62),
      new THREE.Vector3(0.15, 3.65, -0.95),
    ],
    [
      new THREE.Vector3(0.08, 2.6, 0.02),
      new THREE.Vector3(0.45, 3.18, 0.68),
      new THREE.Vector3(0.95, 3.4, 0.92),
    ],
  ];

  const blossomCenters: THREE.Vector3[] = [];
  for (const pts of branchDefs) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.068, 6, false), trunkMat);
    tree.add(limb);
    blossomCenters.push(curve.getPoint(0.58), curve.getPoint(0.82), curve.getPoint(1.0));
  }
  blossomCenters.push(new THREE.Vector3(0.1, 3.35, -0.05));

  // Layered delicate blossom clusters (small varied petals instead of giant poly boulders)
  for (let i = 0; i < blossomCenters.length; i++) {
    const c = blossomCenters[i];
    const clusterCount = 5;
    for (let j = 0; j < clusterCount; j++) {
      const a = (j / clusterCount) * Math.PI * 2 + i * 0.9;
      const dist = 0.16 + ((i * 7 + j * 13) % 10) * 0.024;
      const radius = 0.14 + ((i + j) % 3) * 0.055;
      const mat = j === 0 ? budMat : j % 2 === 0 ? blossomBrightMat : blossomDeepMat;
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 1), mat);
      puff.position.set(
        c.x + Math.cos(a) * dist,
        c.y + ((j % 3) - 1) * 0.09,
        c.z + Math.sin(a) * dist
      );
      puff.scale.set(1.15, 0.72, 1.15);
      tree.add(puff);
    }
  }

  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  return tree;
}

/** Multi-petal sculpted blooming lotus on notched green pad */
function buildLotusCluster(padMat: THREE.Material, petalMat: THREE.Material, goldMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Notched lotus pad
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 18, 1, false, 0.25, Math.PI * 1.85), padMat);
  g.add(pad);

  const subPad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 14, 1, false, 0.4, Math.PI * 1.8), padMat);
  subPad.position.set(0.54, -0.005, 0.32);
  g.add(subPad);

  // Outer & inner blooming petals
  const flower = new THREE.Group();
  flower.position.y = 0.04;
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 7 : 5;
    const tilt = ring === 0 ? 0.78 : 0.42;
    const radius = ring === 0 ? 0.14 : 0.085;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.4;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.21, 5), petalMat);
      petal.scale.set(1, 1, 0.42);
      petal.position.set(Math.cos(a) * radius, 0.08, Math.sin(a) * radius);
      petal.rotation.y = -a + Math.PI / 2;
      petal.rotation.x = tilt;
      flower.add(petal);
    }
  }
  const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldMat);
  stamen.position.y = 0.09;
  flower.add(stamen);
  g.add(flower);

  return g;
}

/** Traditional octagonal glowing palace lantern (八角宫灯) */
function buildPalaceLantern(
  goldMat: THREE.Material,
  redWoodMat: THREE.Material
): { group: THREE.Group; light: THREE.PointLight; glassMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 6), goldMat);
  cord.position.y = -0.28;
  group.add(cord);

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#ffb067',
    emissive: '#ff7b29',
    emissiveIntensity: 1.55,
    roughness: 0.32,
  });

  // Octagonal lantern chamber
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.52, 8), glassMat);
  body.position.y = -0.82;
  group.add(body);

  // Decorative gilded corner ribs
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.54, 0.48), goldMat);
    rib.position.y = -0.82;
    rib.rotation.y = (i / 4) * Math.PI;
    group.add(rib);
  }

  // Sculpted mini upturned canopy roof on top of lantern
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 8), redWoodMat);
  capTop.position.y = -0.5;
  const capTrim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 12), goldMat);
  capTrim.rotation.x = Math.PI / 2;
  capTrim.position.y = -0.57;
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.09, 8), redWoodMat);
  capBot.position.y = -1.11;
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.38, 6), redWoodMat);
  tassel.position.y = -1.34;
  tassel.rotation.x = Math.PI;
  group.add(capTop, capTrim, capBot, tassel);

  const light = new THREE.PointLight('#ff9b52', 1.65, 11.5, 1.75);
  light.position.y = -0.82;
  group.add(light);

  return { group, light, glassMat };
}

/** Traditional stone garden lantern (石灯笼) */
function buildStoneLantern(stoneMat: THREE.Material, warmGlowMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.24, 6), stoneMat);
  base.position.y = 0.12;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.66, 6), stoneMat);
  post.position.y = 0.54;
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 6), stoneMat);
  tray.position.y = 0.91;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.28, 6), warmGlowMat);
  core.position.y = 1.1;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 6), stoneMat);
  cap.position.y = 1.36;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), stoneMat);
  finial.position.y = 1.52;
  g.add(base, post, tray, core, cap, finial);
  return g;
}

export function buildPavilionWorld(scene: THREE.Scene): WorldHandles {
  const root = new THREE.Group();
  const walkableMeshes: THREE.Object3D[] = [];
  const colliders: ObstacleCollider[] = [
    // Main banquet table footprint
    { minX: 0.0, maxX: 2.75, minZ: -2.5, maxZ: -0.8 },
    // Folding screen footprint
    { minX: -4.9, maxX: -2.5, minZ: 0.85, maxZ: 2.85 },
    // West side stone table
    { minX: -4.3, maxX: -2.8, minZ: -5.6, maxZ: -4.1 },
    // East stone bench
    { minX: 4.0, maxX: 6.1, minZ: 1.35, maxZ: 2.35 },
  ];

  // Atmospheric Night Sky & Exponential Fog
  const fog = new THREE.FogExp2('#0c1424', 0.022);
  scene.fog = fog;
  scene.background = new THREE.Color('#080d1a');

  // Balanced Cinematic Three-Point + Moonlight Lighting
  const hemiLight = new THREE.HemisphereLight('#94bce8', '#242030', 1.15);
  root.add(hemiLight);

  const moonLight = new THREE.DirectionalLight('#cbe0ff', 1.45);
  moonLight.position.set(-14, 21, -18);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 55;
  moonLight.shadow.camera.left = -16;
  moonLight.shadow.camera.right = 16;
  moonLight.shadow.camera.top = 16;
  moonLight.shadow.camera.bottom = -16;
  moonLight.shadow.bias = -0.0008;
  root.add(moonLight);

  const frontSoftFill = new THREE.DirectionalLight('#ffd9b0', 0.58);
  frontSoftFill.position.set(5, 7.5, 13);
  root.add(frontSoftFill);

  const warmFill = new THREE.PointLight('#ffbd70', 2.85, 25, 1.4);
  warmFill.position.set(0, 4.1, -1.6);
  root.add(warmFill);

  // Subtle Mind-Read Ambient Rim Light (activates when Mind-Read is on)
  const mindAmbientLight = new THREE.PointLight('#5eead4', 0, 26, 1.5);
  mindAmbientLight.position.set(0, 3.5, 1.2);
  root.add(mindAmbientLight);

  // Full Harvest Moon + Layered Ethereal Halo
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.3, 28, 28),
    new THREE.MeshBasicMaterial({ color: '#fff4d8' })
  );
  moonMesh.position.set(-14.5, 15.8, -34);
  root.add(moonMesh);

  const moonHaloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftGlowSprite('rgba(255,244,210,0.42)', 'rgba(148,196,255,0.14)'),
      transparent: true,
      depthWrite: false,
    })
  );
  moonHaloSprite.position.copy(moonMesh.position);
  moonHaloSprite.scale.set(17, 17, 1);
  root.add(moonHaloSprite);

  // Multi-layered Distant Ink Mountains (水墨远山)
  const mountainLayers: { color: string; opacity: number; coords: [number, number, number, number][] }[] = [
    {
      color: '#111b30',
      opacity: 0.72,
      coords: [
        [-28, 3.8, -36, 17],
        [-8, 5.2, -40, 21],
        [15, 4.6, -38, 19],
        [32, 3.2, -32, 15],
      ],
    },
    {
      color: '#0c1424',
      opacity: 0.92,
      coords: [
        [-22, 2.2, -26, 12],
        [-4, 3.0, -30, 14],
        [13, 2.6, -28, 13],
        [27, 2.0, -22, 11],
        [-29, 1.6, -10, 10],
        [29, 1.8, -8, 11],
      ],
    },
  ];
  for (const layer of mountainLayers) {
    const mat = new THREE.MeshBasicMaterial({
      color: layer.color,
      transparent: true,
      opacity: layer.opacity,
    });
    for (const [x, y, z, r] of layer.coords) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.85, 8), mat);
      m.position.set(x, y, z);
      m.scale.set(1.35, 1, 0.85);
      root.add(m);
    }
  }

  // Gently Animated Moonlit Lotus Pond Water
  const waterGeo = new THREE.PlaneGeometry(84, 84, 36, 36);
  waterGeo.rotateX(-Math.PI / 2);
  const waterBaseY = new Float32Array(waterGeo.attributes.position.count);
  for (let i = 0; i < waterBaseY.length; i++) {
    waterBaseY[i] = waterGeo.attributes.position.getY(i);
  }
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#0b1b2e',
    emissive: '#071324',
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.78,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = -0.42;
  root.add(water);

  // Shimmering Moonlight Reflection Path across the Pond
  const shimmerMat = new THREE.MeshBasicMaterial({
    map: createSoftGlowSprite('rgba(245,235,200,0.28)', 'rgba(148,197,255,0.08)'),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  const moonShimmer = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 22), shimmerMat);
  moonShimmer.rotation.x = -Math.PI / 2;
  moonShimmer.position.set(-8.5, -0.39, -15);
  moonShimmer.rotation.z = -0.28;
  root.add(moonShimmer);

  // Sculpted Blooming Lotus Clusters
  const padMat = new THREE.MeshStandardMaterial({ color: '#1b4f3e', roughness: 0.74 });
  const lotusPetalMat = new THREE.MeshStandardMaterial({
    color: '#f8b9cb',
    emissive: '#6e283c',
    emissiveIntensity: 0.42,
    roughness: 0.36,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#dfb768',
    roughness: 0.3,
    metalness: 0.72,
  });

  const lotusPositions: [number, number][] = [
    [-8.8, 3.2], [-9.4, -1.5], [-7.8, 6.2], [8.5, 2.6],
    [9.3, -2.2], [7.6, 5.8], [-3.8, 7.6], [4.1, 7.2],
    [-6.5, -8.8], [5.8, -9.0], [0.2, -9.8], [10.4, 0.5],
  ];
  const lotusNodes: THREE.Group[] = [];
  for (let i = 0; i < lotusPositions.length; i++) {
    const [lx, lz] = lotusPositions[i];
    const cluster = buildLotusCluster(padMat, lotusPetalMat, goldTrimMat);
    cluster.position.set(lx, -0.38, lz);
    cluster.rotation.y = i * 1.1;
    root.add(cluster);
    lotusNodes.push(cluster);
  }

  // Floating Paper River Lanterns (河灯) Drifting Gently on the Pond
  const riverLanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe2a8',
    emissive: '#ff9640',
    emissiveIntensity: 1.55,
    roughness: 0.35,
  });
  const riverLanterns: { group: THREE.Group; baseX: number; baseZ: number; phase: number }[] = [];
  const rlCoords: [number, number][] = [
    [-8.4, 0.8], [-5.2, 7.0], [5.4, 6.6], [8.8, -0.4],
    [-9.8, -5.5], [8.2, -6.4], [-2.8, -10.5], [3.4, -11.2],
  ];
  for (let i = 0; i < rlCoords.length; i++) {
    const [rx, rz] = rlCoords[i];
    const g = new THREE.Group();
    const basePad = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.04, 8), padMat);
    const lanternCup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.18, 6), riverLanternMat);
    lanternCup.position.y = 0.11;
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createSoftGlowSprite('rgba(255,212,135,0.68)', 'rgba(255,140,60,0.18)'),
        transparent: true,
        depthWrite: false,
      })
    );
    glowSprite.position.y = 0.18;
    glowSprite.scale.set(0.95, 0.95, 1);
    g.add(basePad, lanternCup, glowSprite);
    g.position.set(rx, -0.37, rz);
    root.add(g);
    riverLanterns.push({ group: g, baseX: rx, baseZ: rz, phase: i * 1.35 });
  }

  // Main Stone Pavilion Terrace (Walkable)
  const tileTex = createStonePavingTexture();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    roughness: 0.62,
    metalness: 0.14,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#c4bfb6',
    roughness: 0.56,
    metalness: 0.08,
  });

  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.62, 12.8), stoneMat);
  mainDeck.position.set(0, -0.31, -1.2);
  mainDeck.receiveShadow = true;
  root.add(mainDeck);
  walkableMeshes.push(mainDeck);

  // Carved marble terrace edge coping
  const deckRim = new THREE.Mesh(new THREE.BoxGeometry(14.9, 0.12, 13.1), marbleMat);
  deckRim.position.set(0, -0.05, -1.2);
  deckRim.receiveShadow = true;
  root.add(deckRim);

  // Inner Raised Pavilion Stage around Main Table & Xiao
  const innerStage = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.14, 7.4), marbleMat);
  innerStage.position.set(0, 0.01, -2.5);
  innerStage.receiveShadow = true;
  root.add(innerStage);

  // Embroidered Brocade Carpet Runner on Stage
  const carpetTex = createBrocadeCarpetTexture();
  const carpetMat = new THREE.MeshStandardMaterial({
    map: carpetTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.03, 4.6), carpetMat);
  carpet.position.set(0.3, 0.095, -2.4);
  carpet.receiveShadow = true;
  root.add(carpet);

  // South Entry Stone Bridge (Walkable) with subtle stone step borders
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 5.2), stoneMat);
  bridge.position.set(0, -0.24, 7.2);
  bridge.receiveShadow = true;
  root.add(bridge);
  walkableMeshes.push(bridge);

  // Ornate Marble Balustrade Posts & Carved Railings (望柱雕栏)
  const buildRailSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = -Math.atan2(dz, dx);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.14), marbleMat);
    topRail.position.set(cx, 0.72, cz);
    topRail.rotation.y = angle;
    root.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.09), marbleMat);
    midRail.position.set(cx, 0.44, cz);
    midRail.rotation.y = angle;
    root.add(midRail);

    const lowPlinth = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.12), marbleMat);
    lowPlinth.position.set(cx, 0.11, cz);
    lowPlinth.rotation.y = angle;
    root.add(lowPlinth);

    // Subtle vertical balusters along rail
    const count = Math.max(2, Math.floor(len / 0.85));
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 6), marbleMat);
      bar.position.set(x1 + dx * t, 0.42, z1 + dz * t);
      root.add(bar);
    }
  };

  const postCoords: [number, number][] = [
    [-7.1, -7.4], [-3.55, -7.4], [0, -7.4], [3.55, -7.4], [7.1, -7.4],
    [-7.1, -3.5], [-7.1, 0.5], [-7.1, 5.0],
    [7.1, -3.5], [7.1, 0.5], [7.1, 5.0],
    [-2.1, 5.0], [2.1, 5.0],
    [-1.9, 7.2], [-1.9, 9.6], [1.9, 7.2], [1.9, 9.6],
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.24), marbleMat);
    post.position.set(px, 0.45, pz);
    post.castShadow = true;
    root.add(post);
    // Lotus-bud carved finial (莲花望柱头)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.08, 8), marbleMat);
    collar.position.set(px, 0.93, pz);
    const bud = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 8), marbleMat);
    bud.position.set(px, 1.07, pz);
    root.add(collar, bud);
  }
  buildRailSegment(-7.1, -7.4, 7.1, -7.4);
  buildRailSegment(-7.1, -7.4, -7.1, 5.0);
  buildRailSegment(7.1, -7.4, 7.1, 5.0);
  buildRailSegment(-7.1, 5.0, -2.1, 5.0);
  buildRailSegment(2.1, 5.0, 7.1, 5.0);
  buildRailSegment(-1.9, 5.0, -1.9, 9.6);
  buildRailSegment(1.9, 5.0, 1.9, 9.6);

  // Lacquered Pavilion Pillars, Ornate Brackets, Hanging Plaque & Double Flying-Eave Roof
  const redWoodMat = new THREE.MeshStandardMaterial({
    color: '#721c24',
    roughness: 0.42,
    metalness: 0.16,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    color: '#192336',
    roughness: 0.36,
    metalness: 0.42,
    side: THREE.DoubleSide,
  });

  const pillarCoords: [number, number][] = [
    [-4.1, -5.9],
    [4.1, -5.9],
    [-4.1, 0.9],
    [4.1, 0.9],
  ];

  const lanterns: {
    group: THREE.Group;
    light: THREE.PointLight;
    glassMat: THREE.MeshStandardMaterial;
    phase: number;
  }[] = [];

  for (let i = 0; i < pillarCoords.length; i++) {
    const [px, pz] = pillarCoords[i];
    // Carved marble drum plinth (鼓形柱础)
    const baseDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.3, 14), marbleMat);
    baseDrum.position.set(px, 0.16, pz);
    root.add(baseDrum);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 4.6, 16), redWoodMat);
    pillar.position.set(px, 2.55, pz);
    pillar.castShadow = true;
    root.add(pillar);

    // Gilded upper & lower pillar collars + Dou-gong bracket capitals
    const collarTop = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.04, 8, 16), goldTrimMat);
    collarTop.rotation.x = Math.PI / 2;
    collarTop.position.set(px, 4.42, pz);
    const dougong = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.62), redWoodMat);
    dougong.position.set(px, 4.74, pz);
    const dougongGold = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.66), goldTrimMat);
    dougongGold.position.set(px, 4.62, pz);
    root.add(collarTop, dougong, dougongGold);

    // Hanging Octagonal Palace Lantern
    const lBuilt = buildPalaceLantern(goldTrimMat, redWoodMat);
    const offsetX = px > 0 ? px - 0.56 : px + 0.56;
    const offsetZ = pz > -2 ? pz + 0.42 : pz - 0.42;
    lBuilt.group.position.set(offsetX, 4.78, offsetZ);
    root.add(lBuilt.group);
    lanterns.push({ ...lBuilt, phase: i * 1.45 });
  }

  // Carved Horizontal Beams + Decorative Fretwork Eave Valance (挂落/雀替)
  const beamFB1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.34, 0.34), redWoodMat);
  beamFB1.position.set(0, 4.82, -5.9);
  const beamFB2 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.34, 0.34), redWoodMat);
  beamFB2.position.set(0, 4.82, 0.9);
  const beamLR1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 7.4), redWoodMat);
  beamLR1.position.set(-4.1, 4.82, -2.5);
  const beamLR2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 7.4), redWoodMat);
  beamLR2.position.set(4.1, 4.82, -2.5);
  root.add(beamFB1, beamFB2, beamLR1, beamLR2);

  // Calligraphy Pavilion Plaque (匾额「临水醉月榭」) on the South Front Beam
  const plaqueTex = createPlaqueTexture('临水醉月榭');
  const plaqueBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.78, 0.1),
    [
      goldTrimMat,
      goldTrimMat,
      goldTrimMat,
      goldTrimMat,
      new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.38, metalness: 0.25 }),
      redWoodMat,
    ]
  );
  plaqueBox.position.set(0, 4.35, 1.04);
  plaqueBox.rotation.x = 0.12;
  root.add(plaqueBox);

  // Authentic Curved Double-Tier Flying-Eave Roof (重檐飞檐屋顶)
  const lowerRoof = buildCurvedRoofTier(5.6, 4.85, 1.55, 0.72, roofTileMat, goldTrimMat);
  lowerRoof.position.set(0, 4.95, -2.5);
  root.add(lowerRoof);

  // Clerestory frieze between lower and upper roof tiers
  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.56, 4.6), redWoodMat);
  clerestory.position.set(0, 6.32, -2.5);
  const clerestoryTrim = new THREE.Mesh(new THREE.BoxGeometry(5.72, 0.08, 4.72), goldTrimMat);
  clerestoryTrim.position.set(0, 6.54, -2.5);
  root.add(clerestory, clerestoryTrim);

  const upperRoof = buildCurvedRoofTier(3.7, 3.15, 1.52, 0.58, roofTileMat, goldTrimMat);
  upperRoof.position.set(0, 6.56, -2.5);
  root.add(upperRoof);

  // Gilded Lotus Roof Finial (鎏金宝顶)
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.22, 12), goldTrimMat);
  finialBase.position.set(0, 8.22, -2.5);
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), goldTrimMat);
  finialOrb.position.set(0, 8.46, -2.5);
  const finialTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 10), goldTrimMat);
  finialTip.position.set(0, 8.76, -2.5);
  root.add(finialBase, finialOrb, finialTip);

  // Carved Rosewood Main Banquet Table, Tea Service & Bronze Boshan Incense Burner
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#381c16', roughness: 0.38, metalness: 0.14 });
  const mainTable = new THREE.Group();
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.11, 1.4), darkWoodMat);
  tableTop.position.y = 0.87;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  mainTable.add(tableTop);

  // Carved apron skirt under tabletop
  const apron = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 1.18), darkWoodMat);
  apron.position.y = 0.74;
  mainTable.add(apron);

  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.022, 0.74),
    new THREE.MeshStandardMaterial({ color: '#8e2230', roughness: 0.78 })
  );
  runner.position.y = 0.935;
  const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.014, 0.78), goldTrimMat);
  runnerTrim.position.y = 0.93;
  mainTable.add(runner, runnerTrim);

  for (const [lx, lz] of [[-1.06, -0.54], [1.06, -0.54], [-1.06, 0.54], [1.06, 0.54]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.11), darkWoodMat);
    leg.position.set(lx, 0.425, lz);
    const footGold = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.13), goldTrimMat);
    footGold.position.set(lx, 0.04, lz);
    mainTable.add(leg, footGold);
  }

  // Celadon Porcelain Cups, Dessert Tray & Bronze Boshan Incense Burner (博山炉)
  const cupMat = new THREE.MeshStandardMaterial({ color: '#e6efe9', roughness: 0.2, metalness: 0.12 });
  for (const [cx, cz] of [[-0.56, 0.18], [0.56, -0.18], [-0.14, -0.26]]) {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.02, 12), goldTrimMat);
    saucer.position.set(cx, 0.945, cz);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.052, 0.095, 12), cupMat);
    cup.position.set(cx, 1.0, cz);
    mainTable.add(saucer, cup);
  }

  const censerMat = new THREE.MeshStandardMaterial({ color: '#9c7844', roughness: 0.36, metalness: 0.76 });
  const censerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 0.14, 10), censerMat);
  censerStem.position.set(-0.92, 1.0, -0.24);
  const censerBowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), censerMat);
  censerBowl.scale.set(1, 0.78, 1);
  censerBowl.position.set(-0.92, 1.1, -0.24);
  const censerLid = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.15, 8), censerMat);
  censerLid.position.set(-0.92, 1.2, -0.24);
  mainTable.add(censerStem, censerBowl, censerLid);

  mainTable.position.set(1.35, 0.08, -1.65);
  root.add(mainTable);

  // Rising Wispy Incense Smoke from Boshan Burner
  const smokeCount = 14;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokePhase = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    smokePhase[i] = i / smokeCount;
    smokePos[i * 3] = 0.43;
    smokePos[i * 3 + 1] = 1.4 + smokePhase[i] * 1.4;
    smokePos[i * 3 + 2] = -1.89;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokePoints = new THREE.Points(
    smokeGeo,
    new THREE.PointsMaterial({
      map: createSoftGlowSprite('rgba(225,235,248,0.42)', 'rgba(180,200,225,0.08)'),
      size: 0.32,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })
  );
  root.add(smokePoints);

  // West Carved Hexagonal Side Table (for Ledger clue)
  const westTable = new THREE.Group();
  const wtTop = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.1, 6), darkWoodMat);
  wtTop.position.y = 0.84;
  const wtPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 0.78, 6), darkWoodMat);
  wtPedestal.position.y = 0.4;
  westTable.add(wtTop, wtPedestal);
  westTable.position.set(-3.55, 0.04, -4.85);
  root.add(westTable);

  // East Corridor Carved Stone Bench (for Pouch clue)
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.68), marbleMat);
  benchSeat.position.set(5.05, 0.56, 1.85);
  benchSeat.castShadow = true;
  root.add(benchSeat);
  for (const bx of [4.35, 5.75]) {
    const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.48), marbleMat);
    bLeg.position.set(bx, 0.26, 1.85);
    root.add(bLeg);
  }

  // Painted Three-Leaf Shanshui Folding Screen (山水红梅屏风)
  const screenTex = createInkScreenTexture();
  const screenMat = new THREE.MeshStandardMaterial({ map: screenTex, roughness: 0.62 });
  const screenGroup = new THREE.Group();
  for (let p = -1; p <= 1; p++) {
    const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.3, 0.075), darkWoodMat);
    const panelArt = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.08), screenMat);
    panelArt.position.z = 0.042;
    const panelArtBack = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.08), screenMat);
    panelArtBack.position.z = -0.042;
    panelArtBack.rotation.y = Math.PI;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.18), goldTrimMat);
    foot.position.y = -1.14;
    const leaf = new THREE.Group();
    leaf.add(panelFrame, panelArt, panelArtBack, foot);
    leaf.position.set(p * 0.91, 1.18, Math.abs(p) * 0.22);
    leaf.rotation.y = p * -0.34;
    screenGroup.add(leaf);
  }
  screenGroup.position.set(-3.65, 0, 1.85);
  screenGroup.rotation.y = 0.68;
  root.add(screenGroup);

  // Authentic Sculpted White-Plaster Moon Gate (粉墙黛瓦月洞门) via ExtrudeGeometry with Circular Hole
  const wallMat = new THREE.MeshStandardMaterial({ color: '#ddd6c8', roughness: 0.84 });
  const moonGate = new THREE.Group();
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-2.55, 0);
  wallShape.lineTo(2.55, 0);
  wallShape.lineTo(2.55, 3.85);
  wallShape.lineTo(-2.55, 3.85);
  wallShape.closePath();

  const archHole = new THREE.Path();
  archHole.absarc(0, 1.88, 1.56, 0, Math.PI * 2, true);
  wallShape.holes.push(archHole);

  const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 32,
  });
  wallGeo.translate(0, 0, -0.21);
  const gateWallMesh = new THREE.Mesh(wallGeo, wallMat);
  gateWallMesh.castShadow = true;
  gateWallMesh.receiveShadow = true;
  moonGate.add(gateWallMesh);

  // Subtle dark grey brick rim around moon arch + curved tiled wall coping
  const archRim = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.065, 8, 36), roofTileMat);
  archRim.position.set(0, 1.88, 0);
  const wallCap = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 0.82), roofTileMat);
  wallCap.position.set(0, 3.96, 0);
  const wallRidge = new THREE.Mesh(new THREE.BoxGeometry(5.75, 0.1, 0.24), goldTrimMat);
  wallRidge.position.set(0, 4.12, 0);
  moonGate.add(archRim, wallCap, wallRidge);

  // Story-reactive Shadow-Guard Alert Lanterns beside Moon Gate (activate on guardsAlerted)
  const alertBeaconMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const alertLight = new THREE.PointLight('#ef4444', 0, 10, 1.8);
  alertLight.position.set(0.6, 2.8, 0);
  moonGate.add(alertLight);
  for (const gx of [-1.95, 1.95]) {
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), alertBeaconMat);
    beacon.position.set(gx, 2.95, 0.34);
    moonGate.add(beacon);
  }

  moonGate.position.set(-6.55, 0, -2.55);
  moonGate.rotation.y = Math.PI / 2;
  root.add(moonGate);

  // Graceful Gnarled Ancient Red Plum Trees (古梅)
  root.add(buildGnarledPlumTree(-5.95, 2.7, 1.08, 1.2));
  root.add(buildGnarledPlumTree(6.05, -4.5, 1.16, 3.7));
  root.add(buildGnarledPlumTree(-6.2, -6.6, 0.92, 5.1));

  // Pair of Glowing Stone Garden Lanterns Framing the South Bridge
  const warmStoneGlow = new THREE.MeshBasicMaterial({ color: '#ffebb8' });
  const slLeft = buildStoneLantern(marbleMat, warmStoneGlow);
  slLeft.position.set(-1.5, 0, 4.55);
  const slRight = buildStoneLantern(marbleMat, warmStoneGlow);
  slRight.position.set(1.5, 0, 4.55);
  root.add(slLeft, slRight);

  // Drifting Curved Plum Blossom Petals
  const petalSprite = createPetalSprite();
  const petalCount = 150;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalSpeeds = new Float32Array(petalCount);
  for (let i = 0; i < petalCount; i++) {
    petalPositions[i * 3] = (Math.random() - 0.5) * 24;
    petalPositions[i * 3 + 1] = Math.random() * 9.5 + 0.4;
    petalPositions[i * 3 + 2] = (Math.random() - 0.5) * 22;
    petalSpeeds[i] = 0.32 + Math.random() * 0.52;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = new THREE.PointsMaterial({
    color: '#ffc0cf',
    map: petalSprite,
    size: 0.28,
    transparent: true,
    opacity: 0.9,
    alphaTest: 0.03,
    depthWrite: false,
  });
  root.add(new THREE.Points(petalGeo, petalMat));

  // Warm Golden Pond Fireflies (萤火虫)
  const fireflyCount = 42;
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 6.5 + Math.random() * 7.5;
    fireflyBase[i * 3] = Math.cos(angle) * dist;
    fireflyBase[i * 3 + 1] = 0.35 + Math.random() * 2.2;
    fireflyBase[i * 3 + 2] = Math.sin(angle) * dist - 1.2;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    color: '#ffe58f',
    map: createSoftGlowSprite('rgba(255,244,185,1)', 'rgba(246,196,86,0.38)'),
    size: 0.34,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  root.add(new THREE.Points(fireflyGeo, fireflyMat));

  // Crisp Night Starfield
  const starSprite = createSoftGlowSprite('rgba(255,255,255,1)', 'rgba(180,215,255,0.52)');
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.43;
    const r = 44 + Math.random() * 14;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  root.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: '#e6f1ff',
        map: starSprite,
        size: 0.56,
        transparent: true,
        opacity: 0.84,
        alphaTest: 0.02,
        depthWrite: false,
      })
    )
  );

  // Dual Expanding Shockwave Rings for Script Rewrite & Mind-Read Epiphany
  const pulseRingMat = new THREE.MeshBasicMaterial({
    color: '#f2cf8d',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.35, 56), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.set(0, 0.22, -1.5);
  root.add(pulseRing);

  const pulseInnerMat = new THREE.MeshBasicMaterial({
    color: '#d9534f',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseInner = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.65, 48), pulseInnerMat);
  pulseInner.rotation.x = -Math.PI / 2;
  pulseInner.position.set(0, 0.24, -1.5);
  root.add(pulseInner);

  let pulseProgress = 1;

  // Story-Driven Lighting & Mood Palettes
  const moodConfigs: Record<
    WorldMood,
    { fog: string; sky: string; moon: string; warm: string; warmIntensity: number; petalColor: string }
  > = {
    moonlit: {
      fog: '#0c1424',
      sky: '#080d1a',
      moon: '#c8e0ff',
      warm: '#ffbd70',
      warmIntensity: 2.8,
      petalColor: '#ffc0cf',
    },
    tense: {
      fog: '#121222',
      sky: '#0c0c18',
      moon: '#a9bcf0',
      warm: '#ff9052',
      warmIntensity: 3.1,
      petalColor: '#f8a5b8',
    },
    exposed: {
      fog: '#1d1018',
      sky: '#140b11',
      moon: '#f5d0a9',
      warm: '#ff664d',
      warmIntensity: 3.5,
      petalColor: '#fca5a5',
    },
    triumph: {
      fog: '#151c2a',
      sky: '#0f1624',
      moon: '#fef0a8',
      warm: '#ffd67d',
      warmIntensity: 3.8,
      petalColor: '#fde68a',
    },
    eclipse: {
      fog: '#1b0c12',
      sky: '#12070b',
      moon: '#f87171',
      warm: '#dc2626',
      warmIntensity: 2.2,
      petalColor: '#ef4444',
    },
  };

  let targetMood: WorldMood = 'moonlit';
  const tmpColorFog = new THREE.Color();
  const tmpColorSky = new THREE.Color();
  const tmpColorMoon = new THREE.Color();
  const tmpColorWarm = new THREE.Color();
  const tmpColorPetal = new THREE.Color();

  scene.add(root);

  return {
    root,
    walkableMeshes,
    colliders,
    setMood(mood: WorldMood) {
      targetMood = mood;
    },
    triggerRewritePulse() {
      pulseRingMat.color.set('#f5d08a');
      pulseInnerMat.color.set('#e05d5d');
      pulseProgress = 0;
    },
    triggerMindPulse() {
      pulseRingMat.color.set('#5eead4');
      pulseInnerMat.color.set('#67e8f9');
      pulseProgress = 0;
    },
    update(elapsed: number, dt: number, flags: WorldSceneFlags, mindReadActive: boolean) {
      // 1. Subtle living pond wave ripple
      const wAttr = waterGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < wAttr.count; i++) {
        const wx = wAttr.getX(i);
        const wz = wAttr.getZ(i);
        const wave = Math.sin(wx * 0.24 + elapsed * 1.15) * Math.cos(wz * 0.22 + elapsed * 0.9) * 0.055;
        wAttr.setY(i, waterBaseY[i] + wave);
      }
      wAttr.needsUpdate = true;
      shimmerMat.opacity = 0.56 + Math.sin(elapsed * 1.9) * 0.14;

      // 2. Sway octagonal palace lanterns & natural warm candlelight flicker
      for (const l of lanterns) {
        l.group.rotation.z = Math.sin(elapsed * 1.25 + l.phase) * 0.048;
        l.group.rotation.x = Math.cos(elapsed * 1.05 + l.phase) * 0.032;
        const flare = flags.linExposed ? 0.35 : 0;
        l.light.intensity = 1.55 + flare + Math.sin(elapsed * 5.2 + l.phase) * 0.16;
      }

      // 3. Gentle lotus & floating river lantern drift
      for (let i = 0; i < lotusNodes.length; i++) {
        lotusNodes[i].position.y = -0.38 + Math.sin(elapsed * 1.15 + i) * 0.025;
      }
      for (const rl of riverLanterns) {
        rl.group.position.x = rl.baseX + Math.sin(elapsed * 0.28 + rl.phase) * 0.55;
        rl.group.position.z = rl.baseZ + Math.cos(elapsed * 0.22 + rl.phase) * 0.45;
        rl.group.position.y = -0.37 + Math.sin(elapsed * 1.5 + rl.phase) * 0.022;
        rl.group.rotation.y = elapsed * 0.18 + rl.phase;
      }

      // 4. Rising Boshan incense smoke curls
      const sAttr = smokeGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < smokeCount; i++) {
        smokePhase[i] = (smokePhase[i] + dt * 0.22) % 1;
        const t = smokePhase[i];
        sAttr.setXYZ(
          i,
          0.43 + Math.sin(elapsed * 1.4 + t * 5.2) * (0.04 + t * 0.14),
          1.36 + t * 1.45,
          -1.89 + Math.cos(elapsed * 1.1 + t * 4.5) * (0.03 + t * 0.1)
        );
      }
      sAttr.needsUpdate = true;

      // 5. Drifting plum blossom petals
      const posAttr = petalGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        let px = posAttr.getX(i) + Math.sin(elapsed * 0.8 + i) * dt * 0.42;
        let py = posAttr.getY(i) - petalSpeeds[i] * dt * 0.68;
        let pz = posAttr.getZ(i) + Math.cos(elapsed * 0.65 + i) * dt * 0.28;
        if (py < 0.05) {
          py = 8.8 + Math.random() * 2;
          px = (Math.random() - 0.5) * 22;
          pz = (Math.random() - 0.5) * 20;
        }
        posAttr.setXYZ(i, px, py, pz);
      }
      posAttr.needsUpdate = true;

      // 6. Floating pond fireflies (shift subtly toward jade-cyan when Mind-Read is active!)
      const fAttr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        fAttr.setXYZ(
          i,
          fireflyBase[i * 3] + Math.sin(elapsed * 0.65 + i * 1.7) * 0.65,
          fireflyBase[i * 3 + 1] + Math.sin(elapsed * 1.4 + i) * 0.32,
          fireflyBase[i * 3 + 2] + Math.cos(elapsed * 0.55 + i * 1.3) * 0.65
        );
      }
      fAttr.needsUpdate = true;
      fireflyMat.color.lerp(tmpColorPetal.set(mindReadActive ? '#67e8f9' : '#ffe58f'), dt * 3);

      // 7. Story-reactive Moon Gate shadow-guard alert lanterns & Mind-Read rim glow
      const targetAlert = flags.guardsAlerted ? 1.8 + Math.sin(elapsed * 5) * 0.45 : 0;
      alertBeaconMat.emissiveIntensity += (targetAlert - alertBeaconMat.emissiveIntensity) * dt * 4;
      alertLight.intensity += ((flags.guardsAlerted ? 2.2 : 0) - alertLight.intensity) * dt * 4;
      mindAmbientLight.intensity += ((mindReadActive ? 1.45 : 0) - mindAmbientLight.intensity) * dt * 3.5;

      // 8. Dual Pulse Shockwave
      if (pulseProgress < 1) {
        pulseProgress = Math.min(1, pulseProgress + dt * 0.78);
        const s = 1 + pulseProgress * 13;
        pulseRing.scale.set(s, s, 1);
        pulseRingMat.opacity = (1 - pulseProgress) * 0.82;
        const s2 = 1 + Math.max(0, pulseProgress - 0.08) * 10;
        pulseInner.scale.set(s2, s2, 1);
        pulseInnerMat.opacity = (1 - pulseProgress) * 0.62;
      } else {
        pulseRingMat.opacity = 0;
        pulseInnerMat.opacity = 0;
      }

      // 9. Smooth Story-Driven Mood Lighting Lerp
      const cfg = moodConfigs[targetMood];
      tmpColorFog.set(cfg.fog);
      tmpColorSky.set(cfg.sky);
      tmpColorMoon.set(cfg.moon);
      tmpColorWarm.set(cfg.warm);
      tmpColorPetal.set(cfg.petalColor);
      fog.color.lerp(tmpColorFog, dt * 1.8);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(tmpColorSky, dt * 1.8);
      }
      moonLight.color.lerp(tmpColorMoon, dt * 1.8);
      warmFill.color.lerp(tmpColorWarm, dt * 1.8);
      warmFill.intensity += (cfg.warmIntensity - warmFill.intensity) * dt * 1.8;
      petalMat.color.lerp(tmpColorPetal, dt * 1.8);
    },
    dispose() {
      scene.remove(root);
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
    },
  };
}

export const pavilionNightThemeBuilder: ISceneThemeBuilder = {
  themeId: 'pavilion_night',
  label: '古风月夜荷塘水榭',
  build(scene) {
    return buildPavilionWorld(scene);
  },
};

sceneThemeRegistry.register(pavilionNightThemeBuilder, true);
