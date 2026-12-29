import * as THREE from 'three';
import type { NpcDef, NpcId } from '../core/types';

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
  update: (elapsed: number, dt: number, playerPos: THREE.Vector3, mindReadActive: boolean, isFocused: boolean) => void;
}

export function buildCharacterActor(def: NpcDef): NpcActor {
  const group = new THREE.Group();
  group.position.set(def.position[0], def.position[1], def.position[2]);
  group.rotation.y = def.rotationY;

  const robeMat = new THREE.MeshStandardMaterial({
    color: def.robeColor,
    roughness: 0.62,
    metalness: 0.1,
  });
  const sashMat = new THREE.MeshStandardMaterial({
    color: def.sashColor,
    roughness: 0.4,
    metalness: 0.35,
  });
  const innerRobeMat = new THREE.MeshStandardMaterial({
    color: '#efe7d6',
    roughness: 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#f5dcc8',
    roughness: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#17161b',
    roughness: 0.45,
    metalness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e2be72',
    roughness: 0.3,
    metalness: 0.75,
  });

  // Lower flowing skirt / robe hem
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 0.94, 14), robeMat);
  skirt.position.y = 0.48;
  skirt.castShadow = true;
  group.add(skirt);

  // Inner front pleat panel
  const frontPleat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.12), innerRobeMat);
  frontPleat.position.set(0, 0.48, 0.24);
  group.add(frontPleat);

  // Upper Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.56, 12), robeMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  group.add(torso);

  // Crossed Hanfu Collar (交领)
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.18), innerRobeMat);
  collarL.position.set(-0.04, 1.24, 0.14);
  collarL.rotation.z = -0.35;
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.18), sashMat);
  collarR.position.set(0.04, 1.24, 0.15);
  collarR.rotation.z = 0.35;
  group.add(collarL, collarR);

  // Waist Sash + Jade Tassel
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.13, 14), sashMat);
  belt.position.y = 0.93;
  group.add(belt);

  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.04), sashMat);
  ribbon.position.set(0.1, 0.66, 0.27);
  group.add(ribbon);

  // Flowing Wide Sleeves
  const sleeveL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 8), robeMat);
  sleeveL.position.set(-0.3, 1.08, 0.04);
  sleeveL.rotation.z = 0.32;
  const sleeveR = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 8), robeMat);
  sleeveR.position.set(0.3, 1.08, 0.04);
  sleeveR.rotation.z = -0.32;
  group.add(sleeveL, sleeveR);

  // Role-distinct props
  if (def.id === 'lu_chenzhou') {
    // Sheathed sword at waist
    const sword = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.02, 1.05, 8),
      new THREE.MeshStandardMaterial({ color: '#262b33', metalness: 0.7, roughness: 0.3 })
    );
    sword.position.set(-0.28, 0.78, 0.05);
    sword.rotation.x = 0.68;
    sword.rotation.z = 0.18;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), goldMat);
    hilt.position.set(-0.34, 1.15, 0.35);
    hilt.rotation.x = 0.68;
    group.add(sword, hilt);
  } else if (def.id === 'lin_wanrou') {
    // Delicate silk folding fan held gently
    const fan = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 10, 0, Math.PI * 0.75),
      new THREE.MeshStandardMaterial({ color: '#fbe7ef', side: THREE.DoubleSide, roughness: 0.5 })
    );
    fan.position.set(0.24, 1.02, 0.28);
    fan.rotation.y = -0.45;
    fan.rotation.z = 0.4;
    group.add(fan);
  } else if (def.id === 'xiao_jingheng') {
    // Broad noble shoulder mantle
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.24, 12), sashMat);
    mantle.position.y = 1.32;
    group.add(mantle);
  }

  // Head & Hair Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 10), skinMat);
  neck.position.y = -0.07;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), skinMat);
  head.scale.set(0.96, 1.06, 0.96);
  head.position.y = 0.06;
  head.castShadow = true;
  headGroup.add(head);

  // Subtle stylized eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1b24' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
  eyeL.position.set(-0.06, 0.07, 0.155);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
  eyeR.position.set(0.06, 0.07, 0.155);
  headGroup.add(eyeL, eyeR);

  // Hair cap
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.185, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.075, -0.015);
  headGroup.add(hairCap);

  // Distinct Traditional Hairstyles
  if (def.hairStyle === 'crown') {
    const topKnot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.11, 10), hairMat);
    topKnot.position.set(0, 0.28, -0.02);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.08, 10), goldMat);
    crown.position.set(0, 0.28, -0.02);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), goldMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.3, -0.02);
    headGroup.add(topKnot, crown, pin);
  } else if (def.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), hairMat);
    bun.position.set(0, 0.26, -0.05);
    const hairpin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6), goldMat);
    hairpin.rotation.z = 1.25;
    hairpin.position.set(0.04, 0.28, -0.03);
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.08), hairMat);
    backHair.position.set(0, -0.1, -0.15);
    headGroup.add(bun, hairpin, backHair);
  } else if (def.hairStyle === 'ponytail') {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), hairMat);
    knot.position.set(0, 0.24, -0.07);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.45, 8), hairMat);
    tail.position.set(0, 0.02, -0.17);
    tail.rotation.x = 0.25;
    headGroup.add(knot, tail);
  } else {
    const bunL = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), hairMat);
    bunL.position.set(-0.15, 0.2, -0.02);
    const bunR = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), hairMat);
    bunR.position.set(0.15, 0.2, -0.02);
    headGroup.add(bunL, bunR);
  }

  group.add(headGroup);

  // Ground Hover Highlight Ring
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: def.accentColor,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 28), hoverRingMat);
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.y = 0.04;
  group.add(hoverRing);

  // Mind-Read Ethereal Cyan/Violet Rune Ring (Only visible when Mind-Read unlocked & enabled!)
  const mindRingMat = new THREE.MeshBasicMaterial({
    color: '#67e8f9',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mindRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 32), mindRingMat);
  mindRing.rotation.x = -Math.PI / 2;
  mindRing.position.y = 0.06;
  group.add(mindRing);

  // Invisible Raycast Hit Cylinder
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.95, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.98;
  hitMesh.userData = { interactKind: 'npc', npcId: def.id };
  group.add(hitMesh);

  let isHovered = false;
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
    update(elapsed, dt, playerPos, mindReadActive, isFocused) {
      // Gentle breathing & idle poise
      const breath = Math.sin(elapsed * 2.0 + seed) * 0.016;
      torso.scale.y = 1 + breath;
      headGroup.position.y = 1.56 + breath * 0.7;

      // Turn gently toward player when close or focused
      const dist = Math.hypot(playerPos.x - group.position.x, playerPos.z - group.position.z);
      let targetYaw = def.rotationY;
      if (isFocused || dist < 4.5) {
        targetYaw = Math.atan2(playerPos.x - group.position.x, playerPos.z - group.position.z);
      }
      // Shortest angle lerp
      let diff = targetYaw - group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      group.rotation.y += diff * Math.min(1, dt * 4.5);

      // Hover ring intensity
      const targetHoverOp = isFocused ? 0.78 : isHovered ? 0.65 : 0.2;
      hoverRingMat.opacity += (targetHoverOp - hoverRingMat.opacity) * dt * 8;
      const hoverScale = isHovered || isFocused ? 1.08 + Math.sin(elapsed * 4) * 0.04 : 1;
      hoverRing.scale.set(hoverScale, hoverScale, 1);

      // Mind-read aura ring
      const targetMindOp = mindReadActive ? 0.55 + Math.sin(elapsed * 3.2 + seed) * 0.22 : 0;
      mindRingMat.opacity += (targetMindOp - mindRingMat.opacity) * dt * 6;
      if (mindReadActive) {
        mindRing.rotation.z = elapsed * 0.65;
      }
    },
  };
}

/** Lightweight player silhouette for third-person roaming */
export function buildPlayerAvatar(): THREE.Group {
  const g = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: '#9c2c3d', roughness: 0.52, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f3e5cb', roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ebc883', metalness: 0.7, roughness: 0.3 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f8e0ce', roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#16161c', roughness: 0.45 });

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.44, 0.92, 14), robeMat);
  skirt.position.y = 0.47;
  skirt.castShadow = true;
  g.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.5, 12), trimMat);
  torso.position.y = 1.12;
  g.add(torso);

  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.11, 12), goldMat);
  sash.position.y = 0.9;
  g.add(sash);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), skinMat);
  head.position.y = 1.54;
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64),
    hairMat
  );
  hair.position.set(0, 1.56, -0.01);
  g.add(hair);

  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
  bun.position.set(0, 1.72, -0.04);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), goldMat);
  pin.rotation.z = 1.15;
  pin.position.set(0.03, 1.73, -0.03);
  g.add(bun, pin);

  // Subtle foot locator ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.46, 24),
    new THREE.MeshBasicMaterial({
      color: '#ebc883',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);

  return g;
}
