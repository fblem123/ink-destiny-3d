import * as THREE from 'three';
import type { CluePropBuildResult, ICluePropFactory } from '../core/interfaces';
import { cluePropRegistry } from '../core/registries';
import type { ClueDef, WorldSceneFlags } from '../core/types';
import { createCalligraphyPaperTexture } from './textures';

export interface ClueActor {
  id: string;
  def: ClueDef;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  setHovered: (hovered: boolean) => void;
  update: (elapsed: number, dt: number, collected: boolean, flags: WorldSceneFlags) => void;
}

/** Graceful LatheGeometry Song celadon winepot (青玉暖酒壶) with shattered shards & spilled puddle */
const winepotFactory: ICluePropFactory = {
  propType: 'winepot',
  build(): CluePropBuildResult {
    const visual = new THREE.Group();
    const shardsGroup = new THREE.Group();
    shardsGroup.visible = false;

    const celadonMat = new THREE.MeshStandardMaterial({
      color: '#63b3a5',
      emissive: '#1a4942',
      emissiveIntensity: 0.38,
      roughness: 0.16,
      metalness: 0.28,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e6c278',
      roughness: 0.26,
      metalness: 0.78,
    });

    // Sculpted ewer body profile via LatheGeometry
    const profile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.11, 0.01),
      new THREE.Vector2(0.165, 0.12),
      new THREE.Vector2(0.155, 0.24),
      new THREE.Vector2(0.068, 0.33),
      new THREE.Vector2(0.056, 0.4),
      new THREE.Vector2(0.072, 0.42),
    ];
    const ewer = new THREE.Mesh(new THREE.LatheGeometry(profile, 20), celadonMat);
    ewer.castShadow = true;

    const lid = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.06, 12), goldMat);
    lid.position.y = 0.445;

    // Graceful S-curve spout
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 0.16, 0),
      new THREE.Vector3(0.22, 0.24, 0),
      new THREE.Vector3(0.24, 0.38, 0),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 12, 0.019, 8, false), celadonMat);

    // Arched handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 0.36, 0),
      new THREE.Vector3(-0.22, 0.32, 0),
      new THREE.Vector3(-0.18, 0.14, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.016, 8, false), goldMat);
    visual.add(ewer, lid, spout, handle);

    // Shattered celadon shards + dark-crimson spilled wine puddle (when wineShattered)
    const puddle = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 18),
      new THREE.MeshStandardMaterial({
        color: '#3b1024',
        emissive: '#1e0814',
        roughness: 0.12,
        metalness: 0.45,
        transparent: true,
        opacity: 0.85,
      })
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.y = 0.012;
    shardsGroup.add(puddle);

    for (let i = 0; i < 8; i++) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), celadonMat);
      const a = (i / 8) * Math.PI * 2;
      const dist = 0.14 + (i % 3) * 0.09;
      shard.position.set(Math.cos(a) * dist, 0.035, Math.sin(a) * dist);
      shard.rotation.set(i * 0.6, a, i * 0.4);
      shard.scale.set(1.3, 0.28, 0.85);
      shardsGroup.add(shard);
    }

    return { visual, shardsGroup };
  },
};

/** Carved Lingxi Jade Bi-Disc with golden kintsugi seam & crimson silk tassel */
const jadeFactory: ICluePropFactory = {
  propType: 'jade',
  build(): CluePropBuildResult {
    const visual = new THREE.Group();
    const jadeMat = new THREE.MeshStandardMaterial({
      color: '#79f2e4',
      emissive: '#1ca8b5',
      emissiveIntensity: 0.92,
      roughness: 0.12,
      metalness: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#fce08b',
      emissive: '#d49d35',
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.8,
    });
    const redSilkMat = new THREE.MeshStandardMaterial({ color: '#c42e3b', roughness: 0.55 });

    const disc = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.046, 12, 26), jadeMat);
    disc.position.y = 0.26;
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.01, 8, 22), goldMat);
    innerRim.position.y = 0.26;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.3, 0.062), goldMat);
    crack.position.y = 0.26;
    crack.rotation.z = 0.42;
    const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), redSilkMat);
    knot.position.y = 0.44;
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.16, 6), redSilkMat);
    tassel.position.y = 0.03;
    tassel.rotation.x = Math.PI;
    visual.add(disc, innerRim, crack, knot, tassel);

    return {
      visual,
      animate(elapsed) {
        visual.rotation.y = elapsed * 1.1;
        visual.position.y = Math.sin(elapsed * 2.4) * 0.055;
      },
    };
  },
};

/** Unrolled calligraphy secret scroll with wooden rods & crimson wax seal */
const letterFactory: ICluePropFactory = {
  propType: 'letter',
  build(): CluePropBuildResult {
    const visual = new THREE.Group();
    const paperTex = createCalligraphyPaperTexture(false);
    const paperMat = new THREE.MeshStandardMaterial({
      map: paperTex,
      emissive: '#3d2d14',
      emissiveIntensity: 0.24,
      roughness: 0.74,
    });
    const rodMat = new THREE.MeshStandardMaterial({ color: '#42221a', roughness: 0.45 });
    const sealMat = new THREE.MeshStandardMaterial({
      color: '#c92a2a',
      emissive: '#6e1111',
      emissiveIntensity: 0.55,
      roughness: 0.32,
    });

    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.22), paperMat);
    sheet.position.y = 0.04;
    sheet.rotation.y = 0.32;
    const leftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 10), rodMat);
    leftRod.rotation.x = Math.PI / 2;
    leftRod.position.set(-0.15, 0.05, 0.05);
    leftRod.rotation.z = -0.32;
    const rightRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 10), rodMat);
    rightRod.rotation.x = Math.PI / 2;
    rightRod.position.set(0.15, 0.05, -0.05);
    rightRod.rotation.z = -0.32;
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.02, 14), sealMat);
    seal.position.set(0.04, 0.06, 0.02);

    visual.add(sheet, leftRod, rightRod, seal);
    return { visual };
  },
};

/** Embroidered herbal sachet pouch with gold drawstring & medicinal herb sprigs */
const pouchFactory: ICluePropFactory = {
  propType: 'pouch',
  build(): CluePropBuildResult {
    const visual = new THREE.Group();
    const fabricMat = new THREE.MeshStandardMaterial({
      color: '#8e5a7c',
      emissive: '#381e30',
      emissiveIntensity: 0.38,
      roughness: 0.72,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#ebc883', metalness: 0.65, roughness: 0.28 });
    const herbMat = new THREE.MeshStandardMaterial({ color: '#3b8c6e', roughness: 0.65 });

    const profile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.125, 0.06),
      new THREE.Vector2(0.135, 0.14),
      new THREE.Vector2(0.072, 0.22),
      new THREE.Vector2(0.095, 0.27),
    ];
    const bag = new THREE.Mesh(new THREE.LatheGeometry(profile, 16), fabricMat);
    bag.scale.set(1, 1, 0.78);
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.014, 6, 14), goldMat);
    cord.rotation.x = Math.PI / 2;
    cord.position.y = 0.22;

    // Small green antidote herb leaves resting beside pouch
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 5), herbMat);
      leaf.position.set(0.15 + i * 0.03, 0.025, -0.04 + i * 0.045);
      leaf.rotation.z = Math.PI / 2;
      leaf.rotation.y = i * 0.8;
      visual.add(leaf);
    }

    visual.add(bag, cord);
    return { visual };
  },
};

/** Traditional Chinese thread-bound ledger (线装密档) with open calligraphy & red-ink pages */
const ledgerFactory: ICluePropFactory = {
  propType: 'ledger',
  build(): CluePropBuildResult {
    const visual = new THREE.Group();
    const coverMat = new THREE.MeshStandardMaterial({
      color: '#6b2328',
      emissive: '#300d10',
      emissiveIntensity: 0.34,
      roughness: 0.62,
    });
    const pageTex = createCalligraphyPaperTexture(true);
    const pageMat = new THREE.MeshStandardMaterial({
      map: pageTex,
      roughness: 0.78,
    });

    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.036, 0.26), coverMat);
    cover.position.y = 0.03;
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.022, 0.23), pageMat);
    leftPage.position.set(-0.082, 0.058, 0);
    leftPage.rotation.z = 0.06;
    const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.022, 0.23), pageMat);
    rightPage.position.set(0.082, 0.058, 0);
    rightPage.rotation.z = -0.06;
    visual.add(cover, leftPage, rightPage);

    return { visual };
  },
};

/** Fallback generic antique box factory for custom user story packs */
const fallbackClueFactory: ICluePropFactory = {
  propType: 'default',
  build(def: ClueDef): CluePropBuildResult {
    const visual = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.4,
      })
    );
    box.position.y = 0.2;
    visual.add(box);
    return { visual };
  },
};

cluePropRegistry.register(winepotFactory);
cluePropRegistry.register(jadeFactory);
cluePropRegistry.register(letterFactory);
cluePropRegistry.register(pouchFactory);
cluePropRegistry.register(ledgerFactory);

export function buildClueActor(def: ClueDef): ClueActor {
  const group = new THREE.Group();
  group.position.set(def.position[0], def.position[1], def.position[2]);

  const factory = cluePropRegistry.get(def.meshType) ?? fallbackClueFactory;
  const built = factory.build(def);
  const visual = built.visual;
  const shardsGroup = built.shardsGroup ?? new THREE.Group();
  if (!built.shardsGroup) shardsGroup.visible = false;

  group.add(visual, shardsGroup);

  const glowColor = new THREE.Color(def.color);

  // Subtle Engraved Ground Halo Beacon
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowColor,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 28), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  group.add(halo);

  const glowLight = new THREE.PointLight(def.color, 0.85, 3.8, 2);
  glowLight.position.y = 0.38;
  group.add(glowLight);

  // Raycast Hit Sphere
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 10, 10),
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
      if (def.worldStateReaction === 'winepot' || def.id === 'clue_winepot') {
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

      if (built.animate) {
        built.animate(elapsed, dt, collected, flags);
      } else {
        visual.position.y = collected ? 0 : Math.sin(elapsed * 2.0 + phase) * 0.022;
      }

      const targetHaloOp = isHovered ? 0.95 : collected ? 0.16 : 0.48 + Math.sin(elapsed * 3 + phase) * 0.2;
      haloMat.opacity += (targetHaloOp - haloMat.opacity) * dt * 8;
      const targetScale = isHovered ? 1.24 : 1.0 + Math.sin(elapsed * 2.2 + phase) * 0.06;
      halo.scale.set(targetScale, targetScale, 1);

      glowLight.intensity = collected ? 0.2 : isHovered ? 1.65 : 0.78 + Math.sin(elapsed * 3.2 + phase) * 0.22;
    },
  };
}
