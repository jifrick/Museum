import * as THREE from 'three';
import type {
  CameraMode,
  FrameSlot,
  GraphicsQuality,
  WingId
} from '../types/museum';
import { WING_METADATA } from '../data/wings';
import {
  detectWingAtPosition,
  isInEntranceProximity,
  isPointWalkable,
  resolveMovement
} from '../core/collision';
import type { ProceduralAudioEngine } from '../core/audio';
import { VisitorAvatar } from './avatar';
import { MuseumFrameRegistry } from './frameBuilder';
import { createTextureBundle, type TextureBundle } from './textures';
import { buildMuseumWorld, type WorldHandles } from './worldBuilder';

export interface MuseumEngineCallbacks {
  onWingChange: (wing: WingId) => void;
  onProximityChange: (inProximity: boolean) => void;
  onDoorTransitionChange: (active: boolean) => void;
  onDoorClick: () => void;
  onFrameSelect: (slotId: string) => void;
  onHoverSlotChange: (slot: FrameSlot | null) => void;
}

type ActiveSequence =
  | { type: 'none' }
  | {
      type: 'approach';
      progress: number;
      duration: number;
      startPos: THREE.Vector3;
      endPos: THREE.Vector3;
    }
  | {
      type: 'enter-doors';
      elapsed: number;
      duration: number;
      startPos: THREE.Vector3;
      endPos: THREE.Vector3;
    };

export class MuseumEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: MuseumEngineCallbacks;
  private readonly audio: ProceduralAudioEngine;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();

  private textures: TextureBundle;
  private world: WorldHandles;
  private readonly frameRegistry: MuseumFrameRegistry;
  private readonly avatar: VisitorAvatar;

  private slots: Record<string, FrameSlot>;
  private quality: GraphicsQuality;
  private cameraMode: CameraMode = 'third-person';
  private unlocked = false;
  private doorOpenProgress = 0;

  // Visitor spatial state
  private pos = new THREE.Vector3(0, 0, 48);
  private avatarYaw = 0;
  private cameraYaw = 0;
  private cameraPitch = 0.14;
  private thirdPersonDist = 4.5;
  private currentWing: WingId = 'plaza';
  private lastInProximity = false;

  // Focus state when viewing a frame modal
  private focusedSlotId: string | null = null;
  private focusCamPos = new THREE.Vector3();
  private focusLookAt = new THREE.Vector3();
  private smoothCamPos = new THREE.Vector3(0, 2.7, 52.5);
  private smoothLookAt = new THREE.Vector3(0, 1.6, 48);

  // Input state
  private readonly keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private isDragging = false;
  private dragMoved = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointerId: number | null = null;
  private inputLocked = false;

  private sequence: ActiveSequence = { type: 'none' };
  private rafId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSlots: Record<string, FrameSlot>,
    initialQuality: GraphicsQuality,
    audio: ProceduralAudioEngine,
    callbacks: MuseumEngineCallbacks
  ) {
    this.container = container;
    this.slots = initialSlots;
    this.quality = initialQuality;
    this.audio = audio;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcce2f5);
    this.scene.fog = new THREE.FogExp2(0xe8e4db, 0.0042);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.12, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: initialQuality === 'high',
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, initialQuality === 'high' ? 2 : 1.15)
    );
    this.renderer.shadowMap.enabled = initialQuality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.textures = createTextureBundle(initialQuality);
    this.world = buildMuseumWorld(this.textures, initialQuality);
    this.scene.add(this.world.root);

    this.frameRegistry = new MuseumFrameRegistry();
    this.frameRegistry.buildAll(initialSlots);
    this.scene.add(this.frameRegistry.group);

    this.avatar = new VisitorAvatar();
    this.avatar.group.position.copy(this.pos);
    this.scene.add(this.avatar.group);

    this.bindEvents();
    this.updateCameraImmediate();
    this.loop(performance.now());
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.cameraMode !== 'third-person' || this.focusedSlotId) return;
    this.thirdPersonDist = Math.max(
      2.2,
      Math.min(7.5, this.thirdPersonDist + e.deltaY * 0.0032)
    );
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    this.isDragging = true;
    this.dragMoved = 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isDragging && e.pointerId === this.activePointerId) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.dragMoved += Math.hypot(dx, dy);

      if (!this.focusedSlotId && !this.inputLocked) {
        const sens = this.cameraMode === 'first-person' ? 0.0036 : 0.0044;
        this.cameraYaw -= dx * sens;
        this.cameraPitch = Math.max(
          -0.45,
          Math.min(0.68, this.cameraPitch + dy * sens)
        );
      }
      return;
    }

    // Desktop hover detection when not dragging
    if (e.pointerType === 'mouse' && !this.focusedSlotId && !this.inputLocked) {
      this.updateHoverAtClientPos(e.clientX, e.clientY);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.activePointerId) return;
    this.isDragging = false;
    this.activePointerId = null;

    if (this.dragMoved < 8 && !this.inputLocked) {
      this.handleTapAtClientPos(e.clientX, e.clientY);
    }
  };

  private castRayAtClientPos(
    clientX: number,
    clientY: number,
    targets: THREE.Object3D[]
  ): THREE.Intersection | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hits = this.raycaster.intersectObjects(targets, false);
    return hits.length > 0 ? hits[0] : null;
  }

  private updateHoverAtClientPos(clientX: number, clientY: number): void {
    const hit = this.castRayAtClientPos(
      clientX,
      clientY,
      this.frameRegistry.hitMeshes
    );
    if (hit && hit.distance < 16) {
      const slotId = hit.object.userData.slotId as string | undefined;
      if (slotId && this.slots[slotId]) {
        this.frameRegistry.setHovered(slotId);
        this.renderer.domElement.style.cursor = 'pointer';
        this.callbacks.onHoverSlotChange(this.slots[slotId]);
        return;
      }
    }

    const doorHit = this.castRayAtClientPos(
      clientX,
      clientY,
      this.world.doorClickableMeshes
    );
    if (!this.unlocked && doorHit && doorHit.distance < 34) {
      this.frameRegistry.setHovered(null);
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverSlotChange(null);
      return;
    }

    this.frameRegistry.setHovered(null);
    this.renderer.domElement.style.cursor = 'grab';
    this.callbacks.onHoverSlotChange(null);
  }

  private handleTapAtClientPos(clientX: number, clientY: number): void {
    const frameHit = this.castRayAtClientPos(
      clientX,
      clientY,
      this.frameRegistry.hitMeshes
    );
    if (frameHit && frameHit.distance < 22) {
      const slotId = frameHit.object.userData.slotId as string | undefined;
      if (slotId && this.slots[slotId]) {
        this.focusSlot(slotId);
        this.callbacks.onFrameSelect(slotId);
        return;
      }
    }

    if (!this.unlocked) {
      const doorHit = this.castRayAtClientPos(
        clientX,
        clientY,
        this.world.doorClickableMeshes
      );
      if (doorHit && doorHit.distance < 40) {
        this.callbacks.onDoorClick();
      }
    }
  }

  public setVirtualJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setInputLocked(locked: boolean): void {
    this.inputLocked = locked;
    if (locked) {
      this.keys.clear();
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.avatar.setVisible(mode === 'third-person');
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    if (this.quality === quality) return;
    this.quality = quality;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.15)
    );
    this.renderer.shadowMap.enabled = quality === 'high';
    this.world.setQuality(quality);
  }

  public syncSlots(slots: Record<string, FrameSlot>, changedId?: string): void {
    this.slots = slots;
    if (changedId && slots[changedId]) {
      this.frameRegistry.applySlotTexture(slots[changedId]);
    } else {
      this.frameRegistry.syncAllSlots(slots);
    }
  }

  public approachEntrance(): void {
    if (this.unlocked) {
      this.teleportTo('rotunda');
      return;
    }
    this.focusedSlotId = null;
    this.sequence = {
      type: 'approach',
      progress: 0,
      duration: 1.35,
      startPos: this.pos.clone(),
      endPos: new THREE.Vector3(0, 0, 20.6)
    };
  }

  public unlockAndEnter(): void {
    this.unlocked = true;
    this.focusedSlotId = null;
    this.audio.playUnlockChime();
    this.callbacks.onDoorTransitionChange(true);
    this.sequence = {
      type: 'enter-doors',
      elapsed: 0,
      duration: 2.55,
      startPos: new THREE.Vector3(
        THREE.MathUtils.clamp(this.pos.x, -2.2, 2.2),
        0,
        Math.max(18.5, Math.min(23.5, this.pos.z))
      ),
      endPos: new THREE.Vector3(0, 0, 7.6)
    };
  }

  public skipDoorAnimation(): void {
    if (this.sequence.type !== 'enter-doors') return;
    this.doorOpenProgress = 1;
    this.applyDoorTransform(1);
    this.pos.set(0, 0, 7.6);
    this.avatarYaw = 0;
    this.cameraYaw = 0;
    this.cameraPitch = 0.1;
    this.sequence = { type: 'none' };
    this.callbacks.onDoorTransitionChange(false);
    this.updateCameraImmediate();
  }

  public lockAndExitToPlaza(): void {
    this.unlocked = false;
    this.focusedSlotId = null;
    this.sequence = { type: 'none' };
    this.doorOpenProgress = 0;
    this.applyDoorTransform(0);
    this.teleportTo('plaza');
  }

  public teleportTo(wing: WingId, customPos?: [number, number, number], customYaw?: number): void {
    const meta = WING_METADATA[wing];
    if (meta.requiresUnlock && !this.unlocked) return;

    this.focusedSlotId = null;
    this.sequence = { type: 'none' };

    const targetPos = customPos ?? meta.teleportPos;
    const targetYaw = customYaw ?? meta.teleportYaw;

    this.pos.set(targetPos[0], 0, targetPos[2]);
    this.avatarYaw = targetYaw;
    this.cameraYaw = targetYaw;
    this.cameraPitch = 0.12;
    this.avatar.group.position.copy(this.pos);
    this.avatar.group.rotation.y = this.avatarYaw;
    this.updateCameraImmediate();

    if (wing !== this.currentWing) {
      this.currentWing = wing;
      this.callbacks.onWingChange(wing);
    }
  }

  public focusSlot(slotId: string): void {
    const slot = this.slots[slotId];
    if (!slot) return;
    this.focusedSlotId = slotId;

    const normalX = Math.sin(slot.rotationY);
    const normalZ = Math.cos(slot.rotationY);
    const dist = Math.max(2.15, Math.max(slot.width, slot.height) * 1.15);

    this.focusLookAt.set(slot.position[0], slot.position[1], slot.position[2]);
    this.focusCamPos.set(
      slot.position[0] + normalX * dist,
      Math.max(1.55, slot.position[1] - 0.05),
      slot.position[2] + normalZ * dist
    );

    // Move visitor cleanly just behind the camera viewpoint inside the room
    const standX = slot.position[0] + normalX * (dist + 0.4);
    const standZ = slot.position[2] + normalZ * (dist + 0.4);
    if (isPointWalkable(standX, standZ, this.unlocked)) {
      this.pos.set(standX, 0, standZ);
      this.avatarYaw = Math.atan2(normalX, normalZ);
      this.cameraYaw = this.avatarYaw;
    }
  }

  public clearFocus(): void {
    this.focusedSlotId = null;
  }

  private applyDoorTransform(t: number): void {
    const eased = 1 - Math.pow(1 - t, 3);
    const angle = eased * 1.62;
    this.world.leftDoorPivot.rotation.y = angle;
    this.world.rightDoorPivot.rotation.y = -angle;
    this.world.entranceSpillLight.intensity = 0.8 + eased * 3.6;
    const mat = this.world.entranceSpillGlow.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.08 + eased * 0.28;
  }

  private updateCameraImmediate(): void {
    if (this.cameraMode === 'first-person') {
      const fx = -Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch);
      const fy = -Math.sin(this.cameraPitch);
      const fz = -Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch);
      this.smoothCamPos.set(this.pos.x, 1.68, this.pos.z);
      this.smoothLookAt.set(
        this.pos.x + fx * 6,
        1.68 + fy * 6,
        this.pos.z + fz * 6
      );
    } else {
      const dist = this.computeSafeThirdPersonDist();
      const ox = Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
      const oy = Math.sin(this.cameraPitch) * dist + 0.65;
      const oz = Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
      this.smoothCamPos.set(
        this.pos.x + ox,
        Math.max(0.75, this.pos.y + 1.45 + oy),
        this.pos.z + oz
      );
      this.smoothLookAt.set(this.pos.x, 1.55, this.pos.z);
    }
    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
  }

  private computeSafeThirdPersonDist(): number {
    const desired = this.thirdPersonDist;
    const steps = 6;
    for (let i = steps; i >= 1; i--) {
      const d = (desired * i) / steps;
      const cx = this.pos.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * d;
      const cz = this.pos.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * d;
      if (isPointWalkable(cx, cz, this.unlocked)) {
        return d;
      }
    }
    return 1.35;
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    let speed = 0;

    // Gentle idle animation on central rotunda sculpture
    this.world.animatedSculpture.rotation.y += dt * 0.28;

    if (this.sequence.type === 'approach') {
      this.sequence.progress = Math.min(
        1,
        this.sequence.progress + dt / this.sequence.duration
      );
      const t = 1 - Math.pow(1 - this.sequence.progress, 2.4);
      this.pos.lerpVectors(this.sequence.startPos, this.sequence.endPos, t);
      this.avatarYaw = 0;
      this.cameraYaw += (0 - this.cameraYaw) * Math.min(1, dt * 5);
      this.cameraPitch += (0.1 - this.cameraPitch) * Math.min(1, dt * 5);
      speed = this.sequence.progress < 1 ? 5.2 : 0;

      if (this.sequence.progress >= 1) {
        this.sequence = { type: 'none' };
      }
    } else if (this.sequence.type === 'enter-doors') {
      this.sequence.elapsed += dt;
      const u = Math.min(1, this.sequence.elapsed / this.sequence.duration);

      this.doorOpenProgress = Math.min(1, this.sequence.elapsed / 1.05);
      this.applyDoorTransform(this.doorOpenProgress);

      const walkU = THREE.MathUtils.clamp((u - 0.16) / 0.84, 0, 1);
      const easedWalk = walkU * walkU * (3 - 2 * walkU);
      this.pos.lerpVectors(this.sequence.startPos, this.sequence.endPos, easedWalk);
      this.avatarYaw = 0;
      this.cameraYaw += (0 - this.cameraYaw) * Math.min(1, dt * 6);
      this.cameraPitch += (0.08 - this.cameraPitch) * Math.min(1, dt * 6);
      speed = walkU > 0 && walkU < 1 ? 4.8 : 0;

      if (u >= 1) {
        this.sequence = { type: 'none' };
        this.callbacks.onDoorTransitionChange(false);
      }
    } else if (!this.focusedSlotId && !this.inputLocked) {
      let forwardInput = -this.joyY;
      let strafeInput = this.joyX;

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafeInput += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafeInput -= 1;

      const mag = Math.hypot(forwardInput, strafeInput);
      if (mag > 0.05) {
        const nf = forwardInput / Math.max(1, mag);
        const ns = strafeInput / Math.max(1, mag);
        const sprint =
          this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.45 : 1.0;
        const moveSpeed = 5.6 * sprint;

        const fwdX = -Math.sin(this.cameraYaw);
        const fwdZ = -Math.cos(this.cameraYaw);
        const rightX = Math.cos(this.cameraYaw);
        const rightZ = -Math.sin(this.cameraYaw);

        const dx = (fwdX * nf + rightX * ns) * moveSpeed * dt;
        const dz = (fwdZ * nf + rightZ * ns) * moveSpeed * dt;

        const [resolvedX, resolvedZ] = resolveMovement(
          this.pos.x,
          this.pos.z,
          this.pos.x + dx,
          this.pos.z + dz,
          this.unlocked
        );
        const moved = Math.hypot(resolvedX - this.pos.x, resolvedZ - this.pos.z);
        this.pos.x = resolvedX;
        this.pos.z = resolvedZ;
        speed = moved / dt;

        if (moved > 0.0008) {
          const targetYaw = Math.atan2(-dx, -dz);
          let diff = targetYaw - this.avatarYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.avatarYaw += diff * Math.min(1, dt * 12);
        }
      }
    }

    // Update avatar pose & stride footsteps
    this.avatar.group.position.copy(this.pos);
    this.avatar.group.rotation.y = this.avatarYaw;
    const stepFired = this.avatar.update(dt, speed, this.elapsed);
    if (stepFired) {
      this.audio.playFootstep(this.currentWing);
    }

    // Detect wing changes & plaza entrance proximity
    const detectedWing = detectWingAtPosition(this.pos.x, this.pos.z);
    if (detectedWing !== this.currentWing) {
      this.currentWing = detectedWing;
      this.callbacks.onWingChange(detectedWing);
    }

    const inProx =
      !this.unlocked && isInEntranceProximity(this.pos.x, this.pos.z);
    if (inProx !== this.lastInProximity) {
      this.lastInProximity = inProx;
      this.callbacks.onProximityChange(inProx);
    }

    // Smooth camera update (Focus modal OR 1P/3P follow)
    const camLerp = Math.min(1, dt * 9.5);
    if (this.focusedSlotId) {
      this.smoothCamPos.lerp(this.focusCamPos, camLerp);
      this.smoothLookAt.lerp(this.focusLookAt, camLerp);
    } else if (this.cameraMode === 'first-person') {
      const fx = -Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch);
      const fy = -Math.sin(this.cameraPitch);
      const fz = -Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch);
      const targetPos = new THREE.Vector3(this.pos.x, 1.68, this.pos.z);
      const targetLook = new THREE.Vector3(
        this.pos.x + fx * 6,
        1.68 + fy * 6,
        this.pos.z + fz * 6
      );
      this.smoothCamPos.lerp(targetPos, Math.min(1, dt * 16));
      this.smoothLookAt.lerp(targetLook, Math.min(1, dt * 16));
    } else {
      const dist = this.computeSafeThirdPersonDist();
      const ox = Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
      const oy = Math.sin(this.cameraPitch) * dist + 0.65;
      const oz = Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
      const targetPos = new THREE.Vector3(
        this.pos.x + ox,
        Math.max(0.75, this.pos.y + 1.45 + oy),
        this.pos.z + oz
      );
      const targetLook = new THREE.Vector3(this.pos.x, 1.55, this.pos.z);
      this.smoothCamPos.lerp(targetPos, camLerp);
      this.smoothLookAt.lerp(targetLook, camLerp);
    }

    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);

    // Gate Wing 3 planar reflector rendering to when visitor is inside/near Wing 3
    if (this.world.wing3Reflector) {
      this.world.wing3Reflector.visible =
        this.quality === 'high' &&
        (this.currentWing === 'friends' ||
          (this.currentWing === 'rotunda' && this.pos.z < -4));
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.unbindEvents();
    this.frameRegistry.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
