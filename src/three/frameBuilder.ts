import * as THREE from 'three';
import type { FrameSlot, FrameStyle } from '../types/museum';
import { createEmptySlotCanvasTexture } from './textures';

export interface FrameObjectHandle {
  slotId: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  artMesh: THREE.Mesh;
  hoverRim: THREE.Mesh;
  currentTexture: THREE.Texture;
}

export class MuseumFrameRegistry {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Mesh[] = [];
  private readonly handles = new Map<string, FrameObjectHandle>();
  private readonly sharedMaterials: Record<FrameStyle, THREE.Material>;
  private readonly innerLipMaterials: Record<FrameStyle, THREE.Material>;
  private readonly matBoardMat: THREE.MeshStandardMaterial;
  private hoveredId: string | null = null;

  constructor() {
    this.sharedMaterials = {
      'ornate-gold': new THREE.MeshStandardMaterial({
        color: 0xc59b27,
        roughness: 0.28,
        metalness: 0.82
      }),
      'rose-gold': new THREE.MeshStandardMaterial({
        color: 0xe3aba8,
        roughness: 0.25,
        metalness: 0.78
      }),
      'chrome-obsidian': new THREE.MeshStandardMaterial({
        color: 0x161a24,
        roughness: 0.28,
        metalness: 0.75
      }),
      'museum-birch': new THREE.MeshStandardMaterial({
        color: 0x5c4430,
        roughness: 0.55,
        metalness: 0.15
      })
    };

    this.innerLipMaterials = {
      'ornate-gold': new THREE.MeshStandardMaterial({
        color: 0x8f6b18,
        roughness: 0.35,
        metalness: 0.65
      }),
      'rose-gold': new THREE.MeshStandardMaterial({
        color: 0xf7eded,
        roughness: 0.5,
        metalness: 0.15
      }),
      'chrome-obsidian': new THREE.MeshStandardMaterial({
        color: 0xdce6f5,
        roughness: 0.15,
        metalness: 0.92
      }),
      'museum-birch': new THREE.MeshStandardMaterial({
        color: 0xd9c2a3,
        roughness: 0.5,
        metalness: 0.1
      })
    };

    this.matBoardMat = new THREE.MeshStandardMaterial({
      color: 0xf6f2ea,
      roughness: 0.88,
      metalness: 0.02
    });
  }

  public buildAll(slots: Record<string, FrameSlot>): void {
    for (const slot of Object.values(slots)) {
      this.createFrame(slot);
    }
  }

  private createFrame(slot: FrameSlot): void {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(...slot.position);
    frameGroup.rotation.y = slot.rotationY;

    const w = slot.width;
    const h = slot.height;
    const border =
      slot.frameStyle === 'ornate-gold'
        ? 0.11
        : slot.frameStyle === 'museum-birch'
          ? 0.085
          : 0.055;
    const depth = slot.frameStyle === 'chrome-obsidian' ? 0.065 : 0.075;
    const outerMat = this.sharedMaterials[slot.frameStyle];
    const lipMat = this.innerLipMaterials[slot.frameStyle];

    // Top, Bottom, Left, Right frame molding bars
    const hBarGeo = new THREE.BoxGeometry(w + border * 2, border, depth);
    const vBarGeo = new THREE.BoxGeometry(border, h, depth);

    const topBar = new THREE.Mesh(hBarGeo, outerMat);
    topBar.position.set(0, h / 2 + border / 2, depth / 2);
    const botBar = new THREE.Mesh(hBarGeo, outerMat);
    botBar.position.set(0, -h / 2 - border / 2, depth / 2);
    const leftBar = new THREE.Mesh(vBarGeo, outerMat);
    leftBar.position.set(-w / 2 - border / 2, 0, depth / 2);
    const rightBar = new THREE.Mesh(vBarGeo, outerMat);
    rightBar.position.set(w / 2 + border / 2, 0, depth / 2);

    frameGroup.add(topBar, botBar, leftBar, rightBar);

    // Inner lip / double molding detail
    const lipThickness = 0.024;
    const lipH = new THREE.BoxGeometry(w, lipThickness, depth * 0.72);
    const lipV = new THREE.BoxGeometry(lipThickness, h - lipThickness * 2, depth * 0.72);
    const lipTop = new THREE.Mesh(lipH, lipMat);
    lipTop.position.set(0, h / 2 - lipThickness / 2, depth * 0.36);
    const lipBot = new THREE.Mesh(lipH, lipMat);
    lipBot.position.set(0, -h / 2 + lipThickness / 2, depth * 0.36);
    const lipL = new THREE.Mesh(lipV, lipMat);
    lipL.position.set(-w / 2 + lipThickness / 2, 0, depth * 0.36);
    const lipR = new THREE.Mesh(lipV, lipMat);
    lipR.position.set(w / 2 - lipThickness / 2, 0, depth * 0.36);
    frameGroup.add(lipTop, lipBot, lipL, lipR);

    // Subtle neon backlight rim for Wing 3 chrome-obsidian floating frames
    if (slot.frameStyle === 'chrome-obsidian') {
      const glowGeo = new THREE.PlaneGeometry(w + border * 2.35, h + border * 2.35);
      const glowMat = new THREE.MeshBasicMaterial({
        color: Number(slot.id.slice(2)) % 2 === 0 ? 0x7b2cbf : 0x00f0ff,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide
      });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.z = 0.008;
      frameGroup.add(glow);
    }

    // Backing mat board
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.02, h - 0.02, 0.015),
      this.matBoardMat
    );
    backing.position.z = 0.012;
    frameGroup.add(backing);

    // Canvas / photo surface
    const initialTex = createEmptySlotCanvasTexture(slot);
    const artMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      roughness: 0.68,
      metalness: 0.02
    });
    const artMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 0.055, h - 0.055),
      artMat
    );
    artMesh.position.z = 0.026;
    artMesh.userData.slotId = slot.id;
    frameGroup.add(artMesh);

    // Hover highlight outline (invisible until hovered)
    const rimGeo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(w + border * 2.4, h + border * 2.4, depth + 0.02)
    );
    const rimMat = new THREE.LineBasicMaterial({
      color: 0xffdf7a,
      transparent: true,
      opacity: 0
    });
    const hoverLines = new THREE.LineSegments(rimGeo, rimMat);
    hoverLines.position.z = depth / 2;
    frameGroup.add(hoverLines);

    // Transparent hover rim mesh used to store highlight opacity safely
    const hoverRim = new THREE.Mesh(
      new THREE.PlaneGeometry(w + border * 2.1, h + border * 2.1),
      new THREE.MeshBasicMaterial({
        color: 0xffe082,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    hoverRim.position.z = depth + 0.01;
    hoverRim.userData.rimLines = hoverLines;
    frameGroup.add(hoverRim);

    this.group.add(frameGroup);
    this.hitMeshes.push(artMesh);

    const handle: FrameObjectHandle = {
      slotId: slot.id,
      group: frameGroup,
      hitMesh: artMesh,
      artMesh,
      hoverRim,
      currentTexture: initialTex
    };
    this.handles.set(slot.id, handle);

    if (slot.imageDataUrl) {
      this.applySlotTexture(slot);
    }
  }

  public setHovered(slotId: string | null): void {
    if (this.hoveredId === slotId) return;
    if (this.hoveredId) {
      const prev = this.handles.get(this.hoveredId);
      if (prev) {
        (prev.hoverRim.material as THREE.MeshBasicMaterial).opacity = 0;
        const lines = prev.hoverRim.userData.rimLines as THREE.LineSegments | undefined;
        if (lines) {
          (lines.material as THREE.LineBasicMaterial).opacity = 0;
        }
      }
    }
    this.hoveredId = slotId;
    if (slotId) {
      const cur = this.handles.get(slotId);
      if (cur) {
        (cur.hoverRim.material as THREE.MeshBasicMaterial).opacity = 0.08;
        const lines = cur.hoverRim.userData.rimLines as THREE.LineSegments | undefined;
        if (lines) {
          (lines.material as THREE.LineBasicMaterial).opacity = 0.9;
        }
      }
    }
  }

  public applySlotTexture(slot: FrameSlot): void {
    const handle = this.handles.get(slot.id);
    if (!handle) return;

    const mat = handle.artMesh.material as THREE.MeshStandardMaterial;

    if (!slot.imageDataUrl) {
      const nextTex = createEmptySlotCanvasTexture(slot);
      handle.currentTexture.dispose();
      handle.currentTexture = nextTex;
      mat.map = nextTex;
      mat.needsUpdate = true;
      return;
    }

    const src = slot.imageDataUrl;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Draw image fitted cleanly inside subtle gallery mat border
      const targetAspect = slot.width / slot.height;
      const canvasW = 768;
      const canvasH = Math.max(384, Math.round(canvasW / targetAspect));
      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#f5f1ea';
      ctx.fillRect(0, 0, canvasW, canvasH);

      const pad = 26;
      const innerW = canvasW - pad * 2;
      const innerH = canvasH - pad * 2;
      const innerAspect = innerW / innerH;
      const imgAspect = img.width / Math.max(1, img.height);

      let drawW = innerW;
      let drawH = innerH;
      let drawX = pad;
      let drawY = pad;

      // Center-crop cleanly (cover) so full museum print fills the mat window
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, innerW, innerH);
      ctx.clip();

      if (imgAspect > innerAspect) {
        drawH = innerH;
        drawW = innerH * imgAspect;
        drawX = pad - (drawW - innerW) * 0.5;
      } else {
        drawW = innerW;
        drawH = innerW / imgAspect;
        drawY = pad - (drawH - innerH) * 0.5;
      }
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();

      ctx.strokeStyle = 'rgba(100, 88, 72, 0.32)';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, innerW, innerH);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      handle.currentTexture.dispose();
      handle.currentTexture = tex;
      mat.map = tex;
      mat.needsUpdate = true;
    };
    img.src = src;
  }

  public syncAllSlots(slots: Record<string, FrameSlot>): void {
    for (const slot of Object.values(slots)) {
      this.applySlotTexture(slot);
    }
  }

  public dispose(): void {
    for (const handle of this.handles.values()) {
      handle.currentTexture.dispose();
    }
    for (const mat of Object.values(this.sharedMaterials)) {
      mat.dispose();
    }
    for (const mat of Object.values(this.innerLipMaterials)) {
      mat.dispose();
    }
    this.matBoardMat.dispose();
  }
}

