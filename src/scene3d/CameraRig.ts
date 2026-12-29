import * as THREE from 'three';
import type { CameraMode } from '../core/types';

export interface FocusTarget {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export class CameraRig {
  public playerPos = new THREE.Vector3(0, 0, 5.2);
  public playerYaw = Math.PI; // Facing north (-Z) toward pavilion
  private camYaw = 0; // Orbit angle behind player (0 = looking toward -Z)
  private camPitch = 0.28;
  private camDist = 6.2;
  private mode: CameraMode = 'third';
  private moveTarget: THREE.Vector3 | null = null;
  private focusTarget: FocusTarget | null = null;

  private keys = new Set<string>();
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownPos = { x: 0, y: 0 };
  public didDragSinceDown = false;

  private smoothCamPos = new THREE.Vector3(0, 4.2, 11.4);
  private smoothLookAt = new THREE.Vector3(0, 1.3, 0);

  private domElement: HTMLElement;

  constructor(domElement: HTMLElement) {
    this.domElement = domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    domElement.addEventListener('wheel', this.onWheel, { passive: true });
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  public setMoveTarget(point: THREE.Vector3): void {
    if (this.focusTarget) return;
    this.moveTarget = this.clampToWalkable(point.clone());
  }

  public focusOnPoint(worldPos: THREE.Vector3, offsetDist: number, heightOffset: number): void {
    const dir = new THREE.Vector3().subVectors(this.playerPos, worldPos);
    dir.y = 0;
    if (dir.lengthSq() < 0.05) {
      dir.set(0, 0, 1);
    } else {
      dir.normalize();
    }
    const camPos = worldPos
      .clone()
      .addScaledVector(dir, offsetDist)
      .add(new THREE.Vector3(0, heightOffset, 0));
    const lookAt = worldPos.clone().add(new THREE.Vector3(0, heightOffset - 0.15, 0));
    this.focusTarget = { position: camPos, lookAt };
    this.moveTarget = null;
  }

  public clearFocus(): void {
    this.focusTarget = null;
  }

  public reset(): void {
    this.playerPos.set(0, 0, 5.2);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.moveTarget = null;
    this.focusTarget = null;
  }

  private clampToWalkable(pos: THREE.Vector3): THREE.Vector3 {
    // Allow main pavilion deck [-6.3..6.3, -6.5..4.3] and south stone bridge [-1.4..1.4, 4.3..8.8]
    if (pos.z > 4.3) {
      pos.x = THREE.MathUtils.clamp(pos.x, -1.35, 1.35);
      pos.z = THREE.MathUtils.clamp(pos.z, 4.3, 8.6);
    } else {
      pos.x = THREE.MathUtils.clamp(pos.x, -6.15, 6.15);
      pos.z = THREE.MathUtils.clamp(pos.z, -6.4, 4.3);
    }
    pos.y = 0;
    return pos;
  }

  private isTypingInInput(): boolean {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea';
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.isTypingInInput()) return;
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    this.isDragging = true;
    this.didDragSinceDown = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 5) {
      this.didDragSinceDown = true;
    }

    if (!this.focusTarget) {
      this.camYaw -= dx * 0.0052;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, 0.05, 0.88);
    }
  };

  private onPointerUp = (): void => {
    this.isDragging = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.focusTarget || this.mode === 'first') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.005, 3.2, 11.5);
  };

  public update(camera: THREE.PerspectiveCamera, avatar: THREE.Group, dt: number, canMove: boolean): void {
    // 1. Handle Movement (WASD + Click-to-Move)
    if (canMove && !this.focusTarget && !this.isTypingInInput()) {
      const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      const move = new THREE.Vector3();

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(forward);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(forward);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

      if (move.lengthSq() > 0.001) {
        this.moveTarget = null;
        move.normalize();
        const speed = 4.4;
        this.playerPos.addScaledVector(move, speed * dt);
        this.clampToWalkable(this.playerPos);
        this.playerYaw = Math.atan2(move.x, move.z);
      } else if (this.moveTarget) {
        const toTarget = new THREE.Vector3().subVectors(this.moveTarget, this.playerPos);
        toTarget.y = 0;
        const dist = toTarget.length();
        if (dist < 0.14) {
          this.moveTarget = null;
        } else {
          toTarget.normalize();
          const step = Math.min(dist, 4.6 * dt);
          this.playerPos.addScaledVector(toTarget, step);
          this.clampToWalkable(this.playerPos);
          this.playerYaw = Math.atan2(toTarget.x, toTarget.z);
        }
      }
    }

    // Update avatar transform & visibility
    avatar.position.copy(this.playerPos);
    avatar.rotation.y = this.playerYaw;
    avatar.visible = this.mode === 'third' && !this.focusTarget;

    // 2. Compute Desired Camera Position & LookAt
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.focusTarget) {
      desiredPos.copy(this.focusTarget.position);
      desiredLook.copy(this.focusTarget.lookAt);
    } else if (this.mode === 'first') {
      desiredPos.set(this.playerPos.x, this.playerPos.y + 1.58, this.playerPos.z);
      const lookDir = new THREE.Vector3(
        -Math.sin(this.camYaw) * Math.cos(this.camPitch - 0.12),
        -Math.sin(this.camPitch - 0.18),
        -Math.cos(this.camYaw) * Math.cos(this.camPitch - 0.12)
      );
      desiredLook.copy(desiredPos).addScaledVector(lookDir, 6);
    } else {
      const horiz = Math.cos(this.camPitch) * this.camDist;
      const vert = Math.sin(this.camPitch) * this.camDist;
      desiredPos.set(
        this.playerPos.x + Math.sin(this.camYaw) * horiz,
        this.playerPos.y + 1.65 + vert,
        this.playerPos.z + Math.cos(this.camYaw) * horiz
      );
      desiredLook.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);
    }

    // Smooth camera lerp
    const damp = 1 - Math.exp(-6.5 * dt);
    this.smoothCamPos.lerp(desiredPos, damp);
    this.smoothLookAt.lerp(desiredLook, damp);
    camera.position.copy(this.smoothCamPos);
    camera.lookAt(this.smoothLookAt);
  }
}
