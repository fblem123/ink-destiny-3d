import * as THREE from 'three';
import type { ObstacleCollider } from '../core/interfaces';
import type { CameraMode } from '../core/types';

export interface FocusTarget {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export class CameraRig {
  public playerPos = new THREE.Vector3(0, 0, 6.2);
  public playerYaw = Math.PI; // Facing north (-Z) toward pavilion
  public currentSpeed = 0;

  private camYaw = 0; // Orbit angle behind player (0 = looking toward -Z)
  private camPitch = 0.16;
  private camDist = 7.6;
  private mode: CameraMode = 'third';
  private moveTarget: THREE.Vector3 | null = null;
  private focusTarget: FocusTarget | null = null;
  private colliders: ObstacleCollider[] = [];

  private keys = new Set<string>();
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownPos = { x: 0, y: 0 };
  public didDragSinceDown = false;

  private smoothCamPos = new THREE.Vector3(0, 3.0, 13.6);
  private smoothLookAt = new THREE.Vector3(0, 2.0, -1.2);

  // Reusable scratch vectors to keep per-frame allocations at zero
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _move = new THREE.Vector3();
  private readonly _toTarget = new THREE.Vector3();
  private readonly _desiredPos = new THREE.Vector3();
  private readonly _desiredLook = new THREE.Vector3();
  private readonly _lookDir = new THREE.Vector3();
  private readonly _prevPos = new THREE.Vector3();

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

  public setColliders(colliders: ObstacleCollider[]): void {
    this.colliders = colliders;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  public setMoveTarget(point: THREE.Vector3): void {
    if (this.focusTarget) return;
    this.moveTarget = this.clampToWalkable(point.clone());
  }

  /**
   * Cinematic focus framing. When focusing an NPC, shifts lookAt slightly lower
   * so the character's portrait sits cleanly above the bottom DialogueDrawer.
   */
  public focusOnPoint(
    worldPos: THREE.Vector3,
    offsetDist: number,
    heightOffset: number,
    lookAtHeightOffset?: number
  ): void {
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
    const lookY = lookAtHeightOffset ?? heightOffset - 0.16;
    const lookAt = worldPos.clone().add(new THREE.Vector3(0, lookY, 0));
    this.focusTarget = { position: camPos, lookAt };
    this.moveTarget = null;
  }

  public clearFocus(): void {
    this.focusTarget = null;
  }

  public reset(): void {
    this.playerPos.set(0, 0, 6.2);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.16;
    this.camDist = 7.6;
    this.currentSpeed = 0;
    this.moveTarget = null;
    this.focusTarget = null;
  }

  private clampToWalkable(pos: THREE.Vector3): THREE.Vector3 {
    if (pos.z > 4.35) {
      pos.x = THREE.MathUtils.clamp(pos.x, -1.35, 1.35);
      pos.z = THREE.MathUtils.clamp(pos.z, 4.35, 8.6);
    } else {
      pos.x = THREE.MathUtils.clamp(pos.x, -6.1, 6.1);
      pos.z = THREE.MathUtils.clamp(pos.z, -6.35, 4.35);
    }

    // Gentle AABB collision resolution against tables & folding screen
    const pad = 0.34;
    for (const c of this.colliders) {
      if (
        pos.x > c.minX - pad &&
        pos.x < c.maxX + pad &&
        pos.z > c.minZ - pad &&
        pos.z < c.maxZ + pad
      ) {
        const dLeft = Math.abs(pos.x - (c.minX - pad));
        const dRight = Math.abs(c.maxX + pad - pos.x);
        const dBack = Math.abs(pos.z - (c.minZ - pad));
        const dFront = Math.abs(c.maxZ + pad - pos.z);
        const m = Math.min(dLeft, dRight, dBack, dFront);
        if (m === dLeft) pos.x = c.minX - pad;
        else if (m === dRight) pos.x = c.maxX + pad;
        else if (m === dBack) pos.z = c.minZ - pad;
        else pos.z = c.maxZ + pad;
      }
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

  public update(
    camera: THREE.PerspectiveCamera,
    avatarGroup: THREE.Group,
    elapsed: number,
    dt: number,
    canMove: boolean
  ): number {
    this._prevPos.copy(this.playerPos);

    if (canMove && !this.focusTarget && !this.isTypingInInput()) {
      this._forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      this._right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      this._move.set(0, 0, 0);

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this._move.add(this._forward);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this._move.sub(this._forward);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this._move.add(this._right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this._move.sub(this._right);

      if (this._move.lengthSq() > 0.001) {
        this.moveTarget = null;
        this._move.normalize();
        const speed = 4.4;
        this.playerPos.addScaledVector(this._move, speed * dt);
        this.clampToWalkable(this.playerPos);
        const targetYaw = Math.atan2(this._move.x, this._move.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 11);
      } else if (this.moveTarget) {
        this._toTarget.subVectors(this.moveTarget, this.playerPos);
        this._toTarget.y = 0;
        const dist = this._toTarget.length();
        if (dist < 0.16) {
          this.moveTarget = null;
        } else {
          this._toTarget.normalize();
          const step = Math.min(dist, 4.6 * dt);
          this.playerPos.addScaledVector(this._toTarget, step);
          this.clampToWalkable(this.playerPos);
          const targetYaw = Math.atan2(this._toTarget.x, this._toTarget.z);
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * Math.min(1, dt * 10);
        }
      }
    }

    const movedDist = this._prevPos.distanceTo(this.playerPos);
    const instantSpeed = dt > 0.0001 ? movedDist / dt : 0;
    this.currentSpeed += (instantSpeed - this.currentSpeed) * Math.min(1, dt * 10);

    // Update avatar transform & visibility
    avatarGroup.position.copy(this.playerPos);
    avatarGroup.rotation.y = this.playerYaw;
    avatarGroup.visible = this.mode === 'third' && !this.focusTarget;

    // Compute desired camera position & lookAt
    if (this.focusTarget) {
      this._desiredPos.copy(this.focusTarget.position);
      this._desiredLook.copy(this.focusTarget.lookAt);
    } else if (this.mode === 'first') {
      const headBob = Math.min(1, this.currentSpeed / 3.5) * Math.sin(elapsed * 8.4) * 0.035;
      this._desiredPos.set(this.playerPos.x, this.playerPos.y + 1.58 + headBob, this.playerPos.z);
      this._lookDir.set(
        -Math.sin(this.camYaw) * Math.cos(this.camPitch - 0.12),
        -Math.sin(this.camPitch - 0.18),
        -Math.cos(this.camYaw) * Math.cos(this.camPitch - 0.12)
      );
      this._desiredLook.copy(this._desiredPos).addScaledVector(this._lookDir, 6);
    } else {
      const horiz = Math.cos(this.camPitch) * this.camDist;
      const vert = Math.sin(this.camPitch) * this.camDist;
      this._desiredPos.set(
        this.playerPos.x + Math.sin(this.camYaw) * horiz,
        this.playerPos.y + 1.75 + vert,
        this.playerPos.z + Math.cos(this.camYaw) * horiz
      );
      this._desiredLook.set(
        this.playerPos.x - Math.sin(this.camYaw) * 1.8,
        this.playerPos.y + 1.95,
        this.playerPos.z - Math.cos(this.camYaw) * 1.8
      );
    }

    const damp = 1 - Math.exp(-7.0 * dt);
    this.smoothCamPos.lerp(this._desiredPos, damp);
    this.smoothLookAt.lerp(this._desiredLook, damp);
    camera.position.copy(this.smoothCamPos);
    camera.lookAt(this.smoothLookAt);

    return this.currentSpeed;
  }
}
