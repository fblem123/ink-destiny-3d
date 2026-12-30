import * as THREE from 'three';
import { eventBus } from '../core/eventBus';
import { gameStore } from '../core/gameStore';
import type { WorldHandles } from '../core/interfaces';
import { sceneThemeRegistry } from '../core/registries';
import type { NpcId, ProjectedMarker, StoryPack, WorldSceneFlags } from '../core/types';
import { CameraRig } from './CameraRig';
import {
  buildCharacterActor,
  buildPlayerAvatar,
  type NpcActor,
  type PlayerAvatarHandle,
} from './CharacterBuilder';
import { buildClueActor, type ClueActor } from './ClueObjectBuilder';
// Ensure default pavilion scene theme registers on import
import './WorldBuilder';

export class SceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world!: WorldHandles;
  private cameraRig: CameraRig;
  private playerAvatar: PlayerAvatarHandle;
  private npcActors = new Map<NpcId, NpcActor>();
  private clueActors = new Map<string, ClueActor>();
  private interactables: THREE.Object3D[] = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private projVec = new THREE.Vector3();
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

  private activeFlags: WorldSceneFlags = gameStore.getState().worldFlags;
  private mindReadActive = false;
  private discoveredClues: string[] = [];
  private focusedNpcId: NpcId | null = null;

  private lastMarkerEmit = -1;
  private resizeObserver: ResizeObserver | null = null;
  private unsubscribers: (() => void)[] = [];

  // Click destination indicator ring
  private waypointRing: THREE.Mesh;
  private waypointFade = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 130);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    // Build Player Avatar & Camera Rig
    this.playerAvatar = buildPlayerAvatar();
    this.scene.add(this.playerAvatar.group);
    this.cameraRig = new CameraRig(this.renderer.domElement);

    // Waypoint click indicator ring
    this.waypointRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.32, 28),
      new THREE.MeshBasicMaterial({
        color: '#ebc883',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.waypointRing.rotation.x = -Math.PI / 2;
    this.waypointRing.position.y = 0.05;
    this.scene.add(this.waypointRing);

    // Load active StoryPack scene dynamically through sceneThemeRegistry
    this.loadStoryPackScene(gameStore.getActivePack());

    // DOM Listeners & ResizeObserver
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    this.renderer.domElement.addEventListener('pointermove', this.onHoverMove);
    this.renderer.domElement.addEventListener('click', this.onClick);

    // EventBus bindings
    this.unsubscribers.push(
      eventBus.on('scene:cameraMode', ({ mode }) => {
        this.cameraRig.setMode(mode);
      }),
      eventBus.on('scene:focusNpc', ({ npcId }) => {
        this.focusedNpcId = npcId;
        if (!npcId) {
          this.cameraRig.clearFocus();
          return;
        }
        const actor = this.npcActors.get(npcId);
        if (actor) {
          // Frame character slightly higher in viewport so DialogueDrawer never covers face
          this.cameraRig.focusOnPoint(actor.group.position, 2.65, 1.52, 1.15);
        }
      }),
      eventBus.on('scene:focusClue', ({ clueId }) => {
        if (!clueId) {
          if (!this.focusedNpcId) this.cameraRig.clearFocus();
          return;
        }
        const actor = this.clueActors.get(clueId);
        if (actor) {
          this.cameraRig.focusOnPoint(actor.group.position, 1.7, 0.72, 0.25);
        }
      }),
      eventBus.on('scene:navigateTo', ({ position }) => {
        const pt = new THREE.Vector3(position[0], 0, position[2]);
        this.cameraRig.setMoveTarget(pt);
        this.waypointRing.position.set(pt.x, 0.05, pt.z);
        this.waypointFade = 1;
      }),
      eventBus.on('scene:npcEmotion', ({ npcId, cue }) => {
        this.npcActors.get(npcId)?.triggerEmotion(cue);
      }),
      eventBus.on('scene:worldUpdated', ({ flags, mindReadActive, discoveredClues }) => {
        this.activeFlags = flags;
        this.mindReadActive = mindReadActive;
        this.discoveredClues = discoveredClues;
        this.world.setMood(flags.mood);
      }),
      eventBus.on('scene:rewritePulse', () => {
        this.world.triggerRewritePulse();
      }),
      eventBus.on('scene:mindUnlockPulse', () => {
        this.world.triggerMindPulse();
      }),
      eventBus.on('scene:resetPlayer', () => {
        this.focusedNpcId = null;
        this.cameraRig.reset();
      }),
      eventBus.on('scene:storyPackChanged', () => {
        this.loadStoryPackScene(gameStore.getActivePack());
      })
    );

    this.animate();
  }

  /** Hot-swaps the 3D theme world, NPCs, and clues when switching StoryPacks */
  private loadStoryPackScene(pack: StoryPack): void {
    // Clean up previous scene entities if any
    if (this.world) {
      this.world.dispose();
    }
    for (const actor of this.npcActors.values()) {
      this.scene.remove(actor.group);
    }
    for (const actor of this.clueActors.values()) {
      this.scene.remove(actor.group);
    }
    this.npcActors.clear();
    this.clueActors.clear();
    this.interactables = [];

    // Resolve theme builder from extensible registry
    const themeBuilder = sceneThemeRegistry.resolve(pack.sceneThemeId);
    this.world = themeBuilder.build(this.scene, pack);
    this.cameraRig.setColliders(this.world.colliders);

    for (const npcDef of pack.npcs) {
      const actor = buildCharacterActor(npcDef);
      this.npcActors.set(npcDef.id, actor);
      this.scene.add(actor.group);
      this.interactables.push(actor.hitMesh);
    }

    for (const clueDef of pack.clues) {
      const actor = buildClueActor(clueDef);
      this.clueActors.set(clueDef.id, actor);
      this.scene.add(actor.group);
      this.interactables.push(actor.hitMesh);
    }

    this.lastMarkerEmit = -1;
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.lastMarkerEmit = -1;
  };

  private updatePointer(e: MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onHoverMove = (e: PointerEvent): void => {
    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);

    let hitNpc: NpcId | null = null;
    let hitClue: string | null = null;

    if (hits.length > 0) {
      const data = hits[0].object.userData;
      if (data.interactKind === 'npc') hitNpc = data.npcId as NpcId;
      if (data.interactKind === 'clue') hitClue = data.clueId as string;
    }

    for (const [id, actor] of this.npcActors) {
      actor.setHovered(id === hitNpc);
    }
    for (const [id, actor] of this.clueActors) {
      actor.setHovered(id === hitClue);
    }

    this.renderer.domElement.style.cursor = hitNpc || hitClue ? 'pointer' : 'grab';
  };

  private onClick = (e: MouseEvent): void => {
    if (this.cameraRig.didDragSinceDown) return;
    const state = gameStore.getState();
    if (!state.started || state.endingId) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.interactables, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData;
      if (data.interactKind === 'npc') {
        eventBus.emit('scene:npcClicked', { npcId: data.npcId as NpcId });
        return;
      }
      if (data.interactKind === 'clue') {
        eventBus.emit('scene:clueClicked', { clueId: data.clueId as string });
        return;
      }
    }

    if (!state.activeNpcId && !state.activeClueModalId) {
      const floorHits = this.raycaster.intersectObjects(this.world.walkableMeshes, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        this.cameraRig.setMoveTarget(pt);
        this.waypointRing.position.set(pt.x, 0.05, pt.z);
        this.waypointFade = 1;
      }
    }
  };

  private projectMarkers(elapsed: number): void {
    const markers: ProjectedMarker[] = [];
    const state = gameStore.getState();

    this.camera.updateMatrixWorld();

    for (const [id, actor] of this.npcActors) {
      this.projVec.set(actor.group.position.x, actor.group.position.y + 2.02, actor.group.position.z);
      const distance = this.camera.position.distanceTo(this.projVec);
      this.projVec.project(this.camera);

      const inFront = this.projVec.z < 1 && this.projVec.z > -1;
      const xPct = (this.projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-this.projVec.y * 0.5 + 0.5) * 100;
      const onScreen = inFront && xPct > 5 && xPct < 95 && yPct > 11 && yPct < 90;

      let thought: string | undefined;
      if (this.mindReadActive && state.activeNpcId !== id) {
        const list = actor.def.ambientThoughts;
        const idx = Math.floor((elapsed / 7.2 + actor.def.position[0] + 10) % list.length);
        thought = list[Math.abs(idx) % list.length];
      }

      markers.push({
        id,
        kind: 'npc',
        x: xPct,
        y: Math.max(15, yPct),
        visible: onScreen && distance < 25,
        distance,
        label: actor.def.name,
        sublabel: actor.def.title,
        accentColor: actor.def.accentColor,
        thought,
        isFocused: this.focusedNpcId === id,
      });
    }

    for (const [id, actor] of this.clueActors) {
      this.projVec.set(actor.group.position.x, actor.group.position.y + 0.52, actor.group.position.z);
      const distance = this.camera.position.distanceTo(this.projVec);
      this.projVec.project(this.camera);

      const inFront = this.projVec.z < 1 && this.projVec.z > -1;
      const xPct = (this.projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-this.projVec.y * 0.5 + 0.5) * 100;
      const onScreen = inFront && xPct > 5 && xPct < 95 && yPct > 12 && yPct < 90;

      markers.push({
        id,
        kind: 'clue',
        x: xPct,
        y: yPct,
        visible: onScreen && distance < 18 && !state.activeNpcId,
        distance,
        label: actor.def.name,
        sublabel: this.discoveredClues.includes(id) ? '已查验' : '线索物',
        accentColor: actor.def.color,
        collected: this.discoveredClues.includes(id),
      });
    }

    eventBus.emit('scene:markersUpdated', { markers });
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;
    const state = gameStore.getState();

    if (!state.started) {
      // Sweeping poetic cinematic orbit showcasing the moonlit pavilion & lotus pond
      const angle = elapsed * 0.13;
      this.camera.position.set(Math.sin(angle) * 11.4, 4.4 + Math.sin(elapsed * 0.25) * 0.35, Math.cos(angle) * 11.4 - 1.3);
      this.camera.lookAt(0, 1.85, -1.8);
      this.playerAvatar.group.visible = false;
    } else {
      const canMove =
        !state.activeNpcId &&
        !state.activeClueModalId &&
        !state.endingId &&
        !state.snapshotModalOpen;
      const speed = this.cameraRig.update(this.camera, this.playerAvatar.group, elapsed, dt, canMove);
      this.playerAvatar.update(elapsed, dt, speed);
    }

    this.world.update(elapsed, dt, this.activeFlags, this.mindReadActive);

    for (const [id, actor] of this.npcActors) {
      actor.update(
        elapsed,
        dt,
        this.cameraRig.playerPos,
        this.mindReadActive,
        this.focusedNpcId === id,
        this.activeFlags
      );
    }

    for (const [id, actor] of this.clueActors) {
      actor.update(elapsed, dt, this.discoveredClues.includes(id), this.activeFlags);
    }

    if (this.waypointFade > 0) {
      this.waypointFade = Math.max(0, this.waypointFade - dt * 1.5);
      const mat = this.waypointRing.material as THREE.MeshBasicMaterial;
      mat.opacity = this.waypointFade * 0.78;
      const s = 1 + (1 - this.waypointFade) * 1.18;
      this.waypointRing.scale.set(s, s, 1);
    }

    this.renderer.render(this.scene, this.camera);

    if (
      state.started &&
      !state.endingId &&
      (this.lastMarkerEmit < 0 || elapsed - this.lastMarkerEmit > 0.018)
    ) {
      this.lastMarkerEmit = elapsed;
      this.projectMarkers(elapsed);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointermove', this.onHoverMove);
    this.renderer.domElement.removeEventListener('click', this.onClick);
    this.cameraRig.dispose();
    if (this.world) this.world.dispose();
    for (const unsub of this.unsubscribers) unsub();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
