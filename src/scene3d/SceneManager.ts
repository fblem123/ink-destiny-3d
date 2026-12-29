import * as THREE from 'three';
import { eventBus } from '../core/eventBus';
import { gameStore } from '../core/gameStore';
import type { NpcId, ProjectedMarker, WorldSceneFlags } from '../core/types';
import { PHOENIX_BANQUET_STORY } from '../stories/phoenixBanquet';
import { CameraRig } from './CameraRig';
import { buildCharacterActor, buildPlayerAvatar, type NpcActor } from './CharacterBuilder';
import { buildClueActor, type ClueActor } from './ClueObjectBuilder';
import { buildPavilionWorld, type WorldHandles } from './WorldBuilder';

export class SceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: WorldHandles;
  private cameraRig: CameraRig;
  private playerAvatar: THREE.Group;
  private npcActors = new Map<NpcId, NpcActor>();
  private clueActors = new Map<string, ClueActor>();
  private interactables: THREE.Object3D[] = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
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

  // Click destination indicator
  private waypointRing: THREE.Mesh;
  private waypointFade = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 120);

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
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Build Procedural World
    this.world = buildPavilionWorld(this.scene);

    // Build Player Avatar & Camera Rig
    this.playerAvatar = buildPlayerAvatar();
    this.scene.add(this.playerAvatar);
    this.cameraRig = new CameraRig(this.renderer.domElement);

    // Build NPCs
    for (const npcDef of PHOENIX_BANQUET_STORY.npcs) {
      const actor = buildCharacterActor(npcDef);
      this.npcActors.set(npcDef.id, actor);
      this.scene.add(actor.group);
      this.interactables.push(actor.hitMesh);
    }

    // Build Clues
    for (const clueDef of PHOENIX_BANQUET_STORY.clues) {
      const actor = buildClueActor(clueDef);
      this.clueActors.set(clueDef.id, actor);
      this.scene.add(actor.group);
      this.interactables.push(actor.hitMesh);
    }

    // Waypoint click indicator ring
    this.waypointRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.34, 24),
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

    // DOM Listeners & ResizeObserver for crisp marker lock at any viewport size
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
          this.cameraRig.focusOnPoint(actor.group.position, 2.55, 1.48);
        }
      }),
      eventBus.on('scene:focusClue', ({ clueId }) => {
        if (!clueId) {
          if (!this.focusedNpcId) this.cameraRig.clearFocus();
          return;
        }
        const actor = this.clueActors.get(clueId);
        if (actor) {
          this.cameraRig.focusOnPoint(actor.group.position, 1.75, 0.72);
        }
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
      })
    );

    this.animate();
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

    // 1. Check NPC or Clue interaction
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

    // 2. Otherwise click walkable floor to move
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
    const projVec = new THREE.Vector3();
    const state = gameStore.getState();

    // Ensure camera matrices are strictly up-to-date before projecting
    this.camera.updateMatrixWorld();

    // NPC Markers + Floating Mind-Read Thoughts (percentage coords: 0..100)
    for (const [id, actor] of this.npcActors) {
      projVec.set(actor.group.position.x, actor.group.position.y + 1.98, actor.group.position.z);
      const distance = this.camera.position.distanceTo(projVec);
      projVec.project(this.camera);

      const inFront = projVec.z < 1 && projVec.z > -1;
      const xPct = (projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-projVec.y * 0.5 + 0.5) * 100;
      const onScreen = inFront && xPct > 5 && xPct < 95 && yPct > 11 && yPct < 92;

      // Cycle ambient thought every ~7.5 seconds per NPC when Mind-Read is unlocked & active
      let thought: string | undefined;
      if (this.mindReadActive && state.activeNpcId !== id) {
        const list = actor.def.ambientThoughts;
        const idx = Math.floor((elapsed / 7.5 + actor.def.position[0] + 10) % list.length);
        thought = list[Math.abs(idx) % list.length];
      }

      markers.push({
        id,
        kind: 'npc',
        x: xPct,
        y: Math.max(15, yPct),
        visible: onScreen && distance < 24,
        distance,
        label: actor.def.name,
        sublabel: actor.def.title,
        accentColor: actor.def.accentColor,
        thought,
        isFocused: this.focusedNpcId === id,
      });
    }

    // Clue Markers (percentage coords: 0..100)
    for (const [id, actor] of this.clueActors) {
      projVec.set(actor.group.position.x, actor.group.position.y + 0.48, actor.group.position.z);
      const distance = this.camera.position.distanceTo(projVec);
      projVec.project(this.camera);

      const inFront = projVec.z < 1 && projVec.z > -1;
      const xPct = (projVec.x * 0.5 + 0.5) * 100;
      const yPct = (-projVec.y * 0.5 + 0.5) * 100;
      const onScreen = inFront && xPct > 5 && xPct < 95 && yPct > 12 && yPct < 92;

      markers.push({
        id,
        kind: 'clue',
        x: xPct,
        y: yPct,
        visible: onScreen && distance < 17 && !state.activeNpcId,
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

    // Gently orbit overview camera while on Intro Overlay
    if (!state.started) {
      const angle = elapsed * 0.14;
      this.camera.position.set(Math.sin(angle) * 11.5, 4.8, Math.cos(angle) * 11.5 - 1.2);
      this.camera.lookAt(0, 1.4, -1.6);
      this.playerAvatar.visible = false;
    } else {
      const canMove = !state.activeNpcId && !state.activeClueModalId && !state.endingId;
      this.cameraRig.update(this.camera, this.playerAvatar, dt, canMove);
    }

    this.world.update(elapsed, dt);

    for (const [id, actor] of this.npcActors) {
      actor.update(elapsed, dt, this.cameraRig.playerPos, this.mindReadActive, this.focusedNpcId === id);
    }

    for (const [id, actor] of this.clueActors) {
      actor.update(elapsed, dt, this.discoveredClues.includes(id), this.activeFlags);
    }

    if (this.waypointFade > 0) {
      this.waypointFade = Math.max(0, this.waypointFade - dt * 1.6);
      const mat = this.waypointRing.material as THREE.MeshBasicMaterial;
      mat.opacity = this.waypointFade * 0.72;
      const s = 1 + (1 - this.waypointFade) * 1.15;
      this.waypointRing.scale.set(s, s, 1);
    }

    this.renderer.render(this.scene, this.camera);

    // Emit 2D projected markers every ~16ms (or immediately after resize)
    if (state.started && !state.endingId && (this.lastMarkerEmit < 0 || elapsed - this.lastMarkerEmit > 0.016)) {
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
    for (const unsub of this.unsubscribers) unsub();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
