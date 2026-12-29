import * as THREE from 'three';
import type { ClueDef, WorldSceneFlags } from '../core/types';

export interface ClueActor {
  id: string;
  def: ClueDef;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  setHovered: (hovered: boolean) => void;
  update: (elapsed: number, dt: number, collected: boolean, flags: WorldSceneFlags) => void;
}

export function buildClueActor(def: ClueDef): ClueActor {
  const group = new THREE.Group();
  group.position.set(def.position[0], def.position[1], def.position[2]);

  const visual = new THREE.Group();
  group.add(visual);

  const shardsGroup = new THREE.Group();
  shardsGroup.visible = false;
  group.add(shardsGroup);

  const glowColor = new THREE.Color(def.color);

  if (def.meshType === 'winepot') {
    const celadonMat = new THREE.MeshStandardMaterial({
      color: '#5fa89a',
      emissive: '#1e4a44',
      emissiveIntensity: 0.4,
      roughness: 0.22,
      metalness: 0.3,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), celadonMat);
    body.scale.set(1, 1.25, 1);
    body.position.y = 0.16;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.14, 10), celadonMat);
    neck.position.y = 0.36;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.22, 8), celadonMat);
    spout.position.set(0.16, 0.24, 0);
    spout.rotation.z = -0.78;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 12, Math.PI), celadonMat);
    handle.position.set(-0.14, 0.22, 0);
    handle.rotation.z = Math.PI / 2;
    visual.add(body, neck, spout, handle);

    // Shards for when wine is shattered in Act 2 rewrite!
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), celadonMat);
      const a = (i / 6) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 0.28, 0.05, Math.sin(a) * 0.28);
      shard.scale.set(1.2, 0.35, 0.9);
      shardsGroup.add(shard);
    }
  } else if (def.meshType === 'jade') {
    const jadeMat = new THREE.MeshStandardMaterial({
      color: '#7bf2e6',
      emissive: '#1fb6c4',
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.25,
    });
    const disc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.048, 10, 22), jadeMat);
    disc.position.y = 0.22;
    const crack = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.28, 0.06),
      new THREE.MeshBasicMaterial({ color: '#fce08b' })
    );
    crack.position.y = 0.22;
    crack.rotation.z = 0.42;
    visual.add(disc, crack);
  } else if (def.meshType === 'letter') {
    const paperMat = new THREE.MeshStandardMaterial({
      color: '#f2e4c4',
      emissive: '#4d3a1c',
      emissiveIntensity: 0.32,
      roughness: 0.78,
    });
    const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.2), paperMat);
    scroll.position.y = 0.06;
    scroll.rotation.y = 0.35;
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: '#c82828', emissive: '#6e1111', emissiveIntensity: 0.5 })
    );
    seal.position.set(0.03, 0.09, 0.02);
    visual.add(scroll, seal);
  } else if (def.meshType === 'pouch') {
    const fabricMat = new THREE.MeshStandardMaterial({
      color: '#9c6ade',
      emissive: '#3b216e',
      emissiveIntensity: 0.45,
      roughness: 0.75,
    });
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), fabricMat);
    bag.scale.set(1, 1.15, 0.78);
    bag.position.y = 0.14;
    const cord = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.015, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#ebc883', metalness: 0.6, roughness: 0.3 })
    );
    cord.rotation.x = Math.PI / 2;
    cord.position.y = 0.25;
    visual.add(bag, cord);
  } else {
    const bookMat = new THREE.MeshStandardMaterial({
      color: '#7a2e2e',
      emissive: '#3d1414',
      emissiveIntensity: 0.38,
      roughness: 0.65,
    });
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.24), bookMat);
    cover.position.y = 0.06;
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.055, 0.21),
      new THREE.MeshStandardMaterial({ color: '#f3e7ce', roughness: 0.8 })
    );
    pages.position.y = 0.075;
    visual.add(cover, pages);
  }

  // Halo Beacon Ring
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowColor,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 24), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  group.add(halo);

  // Subtle Point Light for uncollected clue
  const glowLight = new THREE.PointLight(def.color, 0.85, 3.6, 2);
  glowLight.position.y = 0.35;
  group.add(glowLight);

  // Raycast Hit Sphere
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.22;
  hitMesh.userData = { interactKind: 'clue', clueId: def.id };
  group.add(hitMesh);

  let isHovered = false;
  const phase = def.position[0] * 1.1 + def.position[2];

  return {
    id: def.id,
    def,
    group,
    hitMesh,
    setHovered(hovered: boolean) {
      isHovered = hovered;
    },
    update(elapsed, dt, collected, flags) {
      // Special World-State reaction for Winepot!
      if (def.id === 'clue_winepot') {
        if (flags.wineShattered) {
          visual.visible = false;
          shardsGroup.visible = true;
        } else {
          visual.visible = true;
          shardsGroup.visible = false;
          const targetX = flags.wineSwapped ? def.position[0] + 0.45 : def.position[0];
          group.position.x += (targetX - group.position.x) * dt * 4;
        }
      }

      if (def.meshType === 'jade') {
        visual.rotation.y = elapsed * 1.15;
        visual.position.y = Math.sin(elapsed * 2.4 + phase) * 0.055;
      } else {
        visual.position.y = collected ? 0 : Math.sin(elapsed * 2.0 + phase) * 0.025;
      }

      const targetHaloOp = isHovered ? 0.95 : collected ? 0.16 : 0.5 + Math.sin(elapsed * 3 + phase) * 0.2;
      haloMat.opacity += (targetHaloOp - haloMat.opacity) * dt * 8;
      const targetScale = isHovered ? 1.24 : 1.0 + Math.sin(elapsed * 2.2 + phase) * 0.06;
      halo.scale.set(targetScale, targetScale, 1);

      glowLight.intensity = collected ? 0.2 : isHovered ? 1.55 : 0.78 + Math.sin(elapsed * 3.2 + phase) * 0.22;
    },
  };
}
