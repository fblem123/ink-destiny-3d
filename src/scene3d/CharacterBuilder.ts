import * as THREE from 'three';
import type { NpcDef, NpcEmotionCue, NpcId, WorldSceneFlags } from '../core/types';
import {
  createCharacterFaceTexture,
  createRuneCircleTexture,
  createSilkBrocadeTexture,
  createSoftGlowSprite,
} from './textures';

export interface NpcActor {
  id: NpcId;
  def: NpcDef;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  headGroup: THREE.Group;
  mindRing: THREE.Mesh;
  hoverRing: THREE.Mesh;
  baseRotationY: number;
  setHovered: (hovered: boolean) => void;
  triggerEmotion: (cue: NpcEmotionCue) => void;
  update: (
    elapsed: number,
    dt: number,
    playerPos: THREE.Vector3,
    mindReadActive: boolean,
    isFocused: boolean,
    flags: WorldSceneFlags
  ) => void;
}

export interface PlayerAvatarHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, moveSpeed: number) => void;
}

/** Graceful curved Hanfu flowing skirt via LatheGeometry */
function createHanfuSkirtGeometry(isMale: boolean): THREE.LatheGeometry {
  const pts = isMale
    ? [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.39, 0.01),
        new THREE.Vector2(0.34, 0.24),
        new THREE.Vector2(0.28, 0.54),
        new THREE.Vector2(0.23, 0.84),
        new THREE.Vector2(0.21, 0.94),
      ]
    : [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.46, 0.01),
        new THREE.Vector2(0.38, 0.22),
        new THREE.Vector2(0.3, 0.52),
        new THREE.Vector2(0.22, 0.82),
        new THREE.Vector2(0.19, 0.94),
      ];
  return new THREE.LatheGeometry(pts, 20);
}

/** Sculpted flowing wide Hanfu sleeve (广袖) */
function createWideSleeve(robeMat: THREE.Material, innerMat: THREE.Material, skinMat: THREE.Material, side: -1 | 1): THREE.Group {
  const arm = new THREE.Group();
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.135, 0.44, 10), robeMat);
  upper.position.y = -0.2;
  upper.castShadow = true;

  // Flowing outer silk cuff drape
  const cuffDrape = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.34, 10), innerMat);
  cuffDrape.position.set(side * 0.02, -0.36, 0.03);
  cuffDrape.rotation.x = 0.22;

  // Delicate hand emerging from sleeve
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
  hand.scale.set(0.85, 1.1, 0.72);
  hand.position.set(0, -0.44, 0.06);

  arm.add(upper, cuffDrape, hand);
  return arm;
}

/** Flowing translucent silk shawl (披帛) curving behind shoulders */
function createSilkShawl(colorHex: string): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.68, 0.16),
    new THREE.Vector3(-0.42, 1.18, 0.06),
    new THREE.Vector3(-0.22, 1.44, -0.14),
    new THREE.Vector3(0.0, 1.46, -0.18),
    new THREE.Vector3(0.22, 1.44, -0.14),
    new THREE.Vector3(0.42, 1.18, 0.06),
    new THREE.Vector3(0.34, 0.68, 0.16),
  ]);
  const geo = new THREE.TubeGeometry(curve, 24, 0.032, 6, false);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.76,
    roughness: 0.38,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildCharacterActor(def: NpcDef): NpcActor {
  const group = new THREE.Group();
  group.position.set(def.position[0], def.position[1], def.position[2]);
  group.rotation.y = def.rotationY;

  const isMale = def.gender === 'male' || def.hairStyle === 'crown' || def.hairStyle === 'ponytail';
  const expression = def.expression ?? (isMale ? 'regal' : 'gentle');

  const brocadeTex = createSilkBrocadeTexture(def.robeColor, def.accentColor);
  const robeMat = new THREE.MeshStandardMaterial({
    map: brocadeTex,
    roughness: 0.52,
    metalness: 0.14,
  });
  const sashMat = new THREE.MeshStandardMaterial({
    color: def.sashColor,
    roughness: 0.36,
    metalness: 0.38,
  });
  const innerRobeMat = new THREE.MeshStandardMaterial({
    color: '#f3ebd8',
    roughness: 0.62,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isMale ? '#efd5be' : '#f8e2d0',
    roughness: 0.58,
  });
  const faceTex = createCharacterFaceTexture(expression, isMale ? 'male' : 'female');
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.54,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#15141c',
    roughness: 0.38,
    metalness: 0.24,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e5c174',
    roughness: 0.26,
    metalness: 0.78,
  });

  // Body pivot for smooth emotional reactions & breathing poise
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Sculpted LatheGeometry Flowing Hanfu Skirt
  const skirt = new THREE.Mesh(createHanfuSkirtGeometry(isMale), robeMat);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  bodyGroup.add(skirt);

  // Embroidered Front Pleat Panel (马面/蔽膝)
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.88, 0.05), innerRobeMat);
  frontPanel.position.set(0, 0.46, 0.235);
  frontPanel.rotation.x = -0.14;
  const frontBorder = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.06, 0.055), goldMat);
  frontBorder.position.set(0, 0.06, 0.295);
  bodyGroup.add(frontPanel, frontBorder);

  // Sculpted Upper Torso & Shoulders
  const torsoTopR = isMale ? 0.225 : 0.185;
  const torsoBotR = isMale ? 0.205 : 0.175;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(torsoTopR, torsoBotR, 0.54, 16), robeMat);
  torso.position.y = 1.18;
  torso.scale.set(1.08, 1, 0.84);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Crossed Hanfu Collar (交领右衽) with gold piping
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.34, 0.09), innerRobeMat);
  collarL.position.set(-0.045, 1.25, 0.155);
  collarL.rotation.z = -0.34;
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.35, 0.095), sashMat);
  collarR.position.set(0.045, 1.25, 0.162);
  collarR.rotation.z = 0.34;
  bodyGroup.add(collarL, collarR);

  // Ornate Waist Sash + Jade Belt Buckle + Swaying Silk Ribbon
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(torsoBotR + 0.028, torsoBotR + 0.036, 0.125, 18), sashMat);
  belt.position.y = 0.94;
  belt.scale.set(1.06, 1, 0.86);
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), goldMat);
  buckle.position.set(0, 0.94, 0.2);
  buckle.scale.set(1.1, 1.1, 0.45);
  bodyGroup.add(belt, buckle);

  const ribbonPivot = new THREE.Group();
  ribbonPivot.position.set(0.11, 0.9, 0.22);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.024), sashMat);
  ribbon.position.y = -0.24;
  const jadeDrop = new THREE.Mesh(
    new THREE.TorusGeometry(0.034, 0.012, 6, 12),
    new THREE.MeshStandardMaterial({ color: '#78e6d5', roughness: 0.2, metalness: 0.2 })
  );
  jadeDrop.position.y = -0.5;
  ribbonPivot.add(ribbon, jadeDrop);
  bodyGroup.add(ribbonPivot);

  // Flowing Wide Sleeves (广袖)
  const shoulderX = isMale ? 0.255 : 0.215;
  const sleeveL = createWideSleeve(robeMat, innerRobeMat, skinMat, -1);
  sleeveL.position.set(-shoulderX, 1.38, 0.01);
  sleeveL.rotation.z = 0.22;
  const sleeveR = createWideSleeve(robeMat, innerRobeMat, skinMat, 1);
  sleeveR.position.set(shoulderX, 1.38, 0.01);
  sleeveR.rotation.z = -0.22;
  bodyGroup.add(sleeveL, sleeveR);

  // Flowing silk shawl for graceful noblewoman silhouette
  let shawlMesh: THREE.Mesh | null = null;
  if (!isMale && def.propType === 'fan') {
    shawlMesh = createSilkShawl('#f9d0e0');
    bodyGroup.add(shawlMesh);
  }

  // Character-Specific Animated Props (driven by def.propType!)
  let fanGroup: THREE.Group | null = null;
  let swordGroup: THREE.Group | null = null;

  if (def.propType === 'sword') {
    swordGroup = new THREE.Group();
    const scabbard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.018, 1.08, 8),
      new THREE.MeshStandardMaterial({ color: '#1b222c', metalness: 0.72, roughness: 0.28 })
    );
    scabbard.position.y = -0.28;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.05), goldMat);
    guard.position.y = 0.26;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.22, 8), sashMat);
    hilt.position.y = 0.37;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), goldMat);
    pommel.position.y = 0.49;
    swordGroup.add(scabbard, guard, hilt, pommel);
    swordGroup.position.set(-0.29, 0.9, 0.08);
    swordGroup.rotation.x = 0.62;
    swordGroup.rotation.z = 0.16;
    bodyGroup.add(swordGroup);
  } else if (def.propType === 'fan') {
    // Exquisite painted round silk fan (团扇)
    fanGroup = new THREE.Group();
    const fanRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 22), goldMat);
    const fanSilk = new THREE.Mesh(
      new THREE.CircleGeometry(0.156, 20),
      new THREE.MeshStandardMaterial({
        color: '#fdecf3',
        emissive: '#782848',
        emissiveIntensity: 0.12,
        side: THREE.DoubleSide,
        roughness: 0.45,
      })
    );
    const fanHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.24, 6), goldMat);
    fanHandle.position.y = -0.22;
    fanGroup.add(fanRim, fanSilk, fanHandle);
    fanGroup.position.set(0.19, 1.15, 0.28);
    fanGroup.rotation.y = -0.35;
    fanGroup.rotation.z = 0.28;
    bodyGroup.add(fanGroup);
  } else if (def.propType === 'mantle') {
    // Regal noble broad shoulder mantle (云肩/披风) + gilded folding fan
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.37, 0.25, 16), sashMat);
    mantle.position.y = 1.35;
    mantle.scale.set(1.06, 1, 0.88);
    const capeBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.38, 1.15, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: '#141c30', side: THREE.DoubleSide, roughness: 0.55 })
    );
    capeBack.position.set(0, 0.82, -0.04);
    bodyGroup.add(mantle, capeBack);

    fanGroup = new THREE.Group();
    const foldFan = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 12, 0, Math.PI * 0.68),
      new THREE.MeshStandardMaterial({ color: '#f5e8cc', side: THREE.DoubleSide, roughness: 0.45 })
    );
    fanGroup.add(foldFan);
    fanGroup.position.set(0.22, 1.04, 0.24);
    fanGroup.rotation.y = -0.45;
    fanGroup.rotation.z = 0.32;
    bodyGroup.add(fanGroup);
  } else if (def.propType === 'lantern_tray') {
    // Delicate wooden serving tray with tiny glowing teacup
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.025, 14),
      new THREE.MeshStandardMaterial({ color: '#5c2c20', roughness: 0.42 })
    );
    tray.position.set(0, 1.01, 0.32);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.036, 0.065, 10),
      new THREE.MeshStandardMaterial({ color: '#e6f0ea', roughness: 0.22 })
    );
    cup.position.set(0, 1.055, 0.32);
    bodyGroup.add(tray, cup);
  }

  // Sculpted Porcelain Head & Layered Traditional Hairstyles
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.15, 10), skinMat);
  neck.position.y = -0.075;
  headGroup.add(neck);

  // Rotate SphereGeometry -PI/2 so U=0.5 (painted face center) aligns directly with +Z!
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.162, 22, 18), faceMat);
  head.scale.set(0.94, 1.05, 0.95);
  head.position.y = 0.065;
  head.rotation.y = -Math.PI / 2;
  head.castShadow = true;
  headGroup.add(head);

  // Layered hair dome + side framing bangs (鬓发)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.set(0, 0.085, -0.014);
  headGroup.add(hairCap);

  // Soft side temple hair locks framing face
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.24, 6), hairMat);
    sideLock.position.set(side * 0.135, -0.02, 0.035);
    sideLock.rotation.x = Math.PI;
    sideLock.rotation.z = side * 0.12;
    headGroup.add(sideLock);
  }

  // Back flowing ink hair veil
  const backHair = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, isMale ? 0.11 : 0.165, isMale ? 0.42 : 0.56, 12, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    hairMat
  );
  backHair.position.set(0, -0.14, -0.065);
  headGroup.add(backHair);

  // Traditional Headpieces
  let hairRibbon: THREE.Mesh | null = null;
  if (def.hairStyle === 'crown') {
    const topKnot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.11, 12), hairMat);
    topKnot.position.set(0, 0.275, -0.02);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.085, 12), goldMat);
    crown.position.set(0, 0.28, -0.02);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.29, 6), goldMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.295, -0.02);
    hairRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.012), sashMat);
    hairRibbon.position.set(0, 0.1, -0.18);
    headGroup.add(topKnot, crown, pin, hairRibbon);
  } else if (def.hairStyle === 'bun') {
    const bunMain = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 12), hairMat);
    bunMain.position.set(0, 0.255, -0.035);
    bunMain.scale.set(1.15, 0.9, 1);
    const hairpin = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.34, 6), goldMat);
    hairpin.rotation.z = 1.24;
    hairpin.position.set(0.04, 0.27, -0.02);
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#ffd599', emissiveIntensity: 0.35 })
    );
    pearl.position.set(0.18, 0.21, 0.01);
    headGroup.add(bunMain, hairpin, pearl);
  } else if (def.hairStyle === 'ponytail') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 8, 14), goldMat);
    ring.position.set(0, 0.23, -0.075);
    ring.rotation.x = 0.65;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.48, 8), hairMat);
    tail.position.set(0, 0.02, -0.175);
    tail.rotation.x = 0.28;
    hairRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.38, 0.012), sashMat);
    hairRibbon.position.set(0.02, 0.05, -0.19);
    headGroup.add(ring, tail, hairRibbon);
  } else {
    // Adorable twin buns with red silk ribbons
    const redSilk = new THREE.MeshStandardMaterial({ color: '#c83e4d', roughness: 0.5 });
    for (const side of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), hairMat);
      bun.position.set(side * 0.145, 0.21, -0.02);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 12), redSilk);
      tie.position.set(side * 0.145, 0.21, -0.02);
      tie.rotation.y = side * 0.6;
      headGroup.add(bun, tie);
    }
  }

  bodyGroup.add(headGroup);

  // Subtle Ground Hover Ring
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: def.accentColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.54, 32), hoverRingMat);
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.y = 0.04;
  group.add(hoverRing);

  // Ethereal Cyan-Jade Lotus Rune Ring (strictly visible ONLY when Mind-Read is unlocked & enabled)
  const runeTex = createRuneCircleTexture();
  const mindRingMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mindRing = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), mindRingMat);
  mindRing.rotation.x = -Math.PI / 2;
  mindRing.position.y = 0.055;
  group.add(mindRing);

  // Subtle rising Mind-Read spirit mote sprite
  const mindAuraSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftGlowSprite('rgba(103,232,249,0.52)', 'rgba(94,234,212,0.08)'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mindAuraSprite.position.set(0, 1.65, 0);
  mindAuraSprite.scale.set(1.15, 1.15, 1);
  group.add(mindAuraSprite);

  // Invisible Raycast Hit Cylinder
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.98, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.99;
  hitMesh.userData = { interactKind: 'npc', npcId: def.id };
  group.add(hitMesh);

  let isHovered = false;
  let emotionTimer = 0;
  let emotionType: NpcEmotionCue | null = null;
  const seed = def.position[0] * 1.7 + def.position[2] * 0.9;

  return {
    id: def.id,
    def,
    group,
    hitMesh,
    headGroup,
    mindRing,
    hoverRing,
    baseRotationY: def.rotationY,
    setHovered(hovered: boolean) {
      isHovered = hovered;
    },
    triggerEmotion(cue: NpcEmotionCue) {
      emotionType = cue;
      emotionTimer = 1.0;
    },
    update(elapsed, dt, playerPos, mindReadActive, isFocused, flags) {
      // Natural breathing & subtle silk sway in night breeze
      const breath = Math.sin(elapsed * 2.0 + seed) * 0.015;
      torso.scale.y = 1 + breath;
      headGroup.position.y = 1.56 + breath * 0.65;
      ribbonPivot.rotation.z = Math.sin(elapsed * 1.6 + seed) * 0.08;
      ribbonPivot.rotation.x = Math.cos(elapsed * 1.3 + seed) * 0.05;
      if (hairRibbon) {
        hairRibbon.rotation.x = 0.14 + Math.sin(elapsed * 2.1 + seed) * 0.08;
      }
      if (shawlMesh) {
        shawlMesh.rotation.z = Math.sin(elapsed * 1.3 + seed) * 0.028;
      }

      // Role-specific graceful idle + story-reactive animations
      if (fanGroup && def.propType === 'fan') {
        const exposed = def.id === 'lin_wanrou' && flags.linExposed;
        if (exposed) {
          // Drops fan nervously when exposed!
          fanGroup.position.y += (0.88 - fanGroup.position.y) * dt * 4;
          fanGroup.rotation.z += (0.95 - fanGroup.rotation.z) * dt * 4;
        } else {
          fanGroup.position.y += (1.15 - fanGroup.position.y) * dt * 4;
          fanGroup.rotation.z = 0.28 + Math.sin(elapsed * 2.2 + seed) * 0.12;
        }
      } else if (fanGroup && def.propType === 'mantle') {
        fanGroup.rotation.z = 0.32 + Math.sin(elapsed * 1.5 + seed) * 0.06;
      }

      // Emotional micro-reaction (startle recoil on shock, respectful nod on trust)
      if (emotionTimer > 0) {
        emotionTimer = Math.max(0, emotionTimer - dt * 1.35);
        const wave = Math.sin(emotionTimer * Math.PI);
        if (emotionType === 'shock') {
          bodyGroup.position.z = -wave * 0.14;
          headGroup.rotation.x = -wave * 0.16;
        } else if (emotionType === 'trust') {
          headGroup.rotation.x = wave * 0.22;
          bodyGroup.position.z = 0;
        }
      } else {
        bodyGroup.position.z *= Math.max(0, 1 - dt * 6);
        headGroup.rotation.x *= Math.max(0, 1 - dt * 6);
      }

      // Turn gracefully toward player when close or focused
      const dist = Math.hypot(playerPos.x - group.position.x, playerPos.z - group.position.z);
      let targetYaw = def.rotationY;
      if (isFocused || dist < 4.8) {
        targetYaw = Math.atan2(playerPos.x - group.position.x, playerPos.z - group.position.z);
      }
      let diff = targetYaw - group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      group.rotation.y += diff * Math.min(1, dt * 4.5);

      // Ground hover ring
      const targetHoverOp = isFocused ? 0.8 : isHovered ? 0.68 : 0.2;
      hoverRingMat.opacity += (targetHoverOp - hoverRingMat.opacity) * dt * 8;
      const hoverScale = isHovered || isFocused ? 1.08 + Math.sin(elapsed * 4) * 0.04 : 1;
      hoverRing.scale.set(hoverScale, hoverScale, 1);

      // Mind-Read lotus rune circle & ethereal cyan-jade halo
      const targetMindOp = mindReadActive ? 0.72 + Math.sin(elapsed * 2.8 + seed) * 0.18 : 0;
      mindRingMat.opacity += (targetMindOp - mindRingMat.opacity) * dt * 6;
      const auraMat = mindAuraSprite.material as THREE.SpriteMaterial;
      auraMat.opacity += ((mindReadActive ? 0.42 : 0) - auraMat.opacity) * dt * 5;
      if (mindReadActive) {
        mindRing.rotation.z = elapsed * 0.48;
      }
    },
  };
}

/** Graceful playable noblewoman avatar (沈清辞) for third-person roaming with walking gait sway */
export function buildPlayerAvatar(): PlayerAvatarHandle {
  const g = new THREE.Group();

  const brocadeTex = createSilkBrocadeTexture('#96283a', '#f2cf8d');
  const robeMat = new THREE.MeshStandardMaterial({ map: brocadeTex, roughness: 0.46, metalness: 0.14 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f5ead3', roughness: 0.54 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ebc883', metalness: 0.76, roughness: 0.26 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f8e2d0', roughness: 0.56 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#15141c', roughness: 0.4, metalness: 0.22 });

  const body = new THREE.Group();
  g.add(body);

  const skirt = new THREE.Mesh(createHanfuSkirtGeometry(false), robeMat);
  skirt.castShadow = true;
  body.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.185, 0.5, 14), trimMat);
  torso.position.y = 1.13;
  torso.scale.set(1.04, 1, 0.84);
  body.add(torso);

  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.11, 16), goldMat);
  sash.position.y = 0.91;
  sash.scale.set(1.05, 1, 0.86);
  body.add(sash);

  const sleeveL = createWideSleeve(trimMat, robeMat, skinMat, -1);
  sleeveL.position.set(-0.2, 1.32, 0);
  sleeveL.rotation.z = 0.2;
  const sleeveR = createWideSleeve(trimMat, robeMat, skinMat, 1);
  sleeveR.position.set(0.2, 1.32, 0);
  sleeveR.rotation.z = -0.2;
  body.add(sleeveL, sleeveR);

  const shawl = createSilkShawl('#f3c499');
  body.add(shawl);

  const faceTex = createCharacterFaceTexture('regal', 'female');
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 18, 16),
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.55 })
  );
  head.position.y = 1.54;
  head.rotation.y = -Math.PI / 2;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.166, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hair.position.set(0, 1.56, -0.01);
  const backHair = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.16, 0.54, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    hairMat
  );
  backHair.position.set(0, 1.34, -0.06);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), hairMat);
  bun.position.set(0, 1.72, -0.035);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 6), goldMat);
  pin.rotation.z = 1.18;
  pin.position.set(0.03, 1.73, -0.025);
  body.add(hair, backHair, bun, pin);

  // Subtle gilded foot locator ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.45, 28),
    new THREE.MeshBasicMaterial({
      color: '#ebc883',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);

  return {
    group: g,
    update(elapsed: number, _dt: number, moveSpeed: number) {
      const walkFactor = Math.min(1, moveSpeed / 3.5);
      const stepPhase = elapsed * 8.2;
      body.position.y = walkFactor * Math.abs(Math.sin(stepPhase)) * 0.045;
      body.rotation.z = walkFactor * Math.sin(stepPhase) * 0.03;
      sleeveL.rotation.x = walkFactor * Math.sin(stepPhase) * 0.32;
      sleeveR.rotation.x = -walkFactor * Math.sin(stepPhase) * 0.32;
      shawl.rotation.z = Math.sin(elapsed * 2.2) * (0.03 + walkFactor * 0.06);
    },
  };
}
