import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { GraphicsQuality } from '../types/museum';
import { createWingSignTexture, type TextureBundle } from './textures';

export interface WorldHandles {
  root: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  doorClickableMeshes: THREE.Mesh[];
  entranceSpillLight: THREE.SpotLight;
  entranceSpillGlow: THREE.Mesh;
  wing3Reflector: Reflector | null;
  wing3FallbackFloor: THREE.Mesh;
  wing3GlassOverlay: THREE.Mesh;
  animatedSculpture: THREE.Object3D;
  sunDirectionalLight: THREE.DirectionalLight;
  setQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

/**
 * Generates a sweeping Frank-Gehry-inspired curved translucent glass sail.
 */
function createGlassSailMesh(
  params: {
    width: number;
    height: number;
    curveX: number;
    curveZ: number;
    twist: number;
  },
  glassMat: THREE.Material,
  ribMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const segU = 18;
  const segV = 18;
  const geo = new THREE.PlaneGeometry(params.width, params.height, segU, segV);
  const pos = geo.attributes.position;

  const topEdgePoints: THREE.Vector3[] = [];
  const leftEdgePoints: THREE.Vector3[] = [];
  const rightEdgePoints: THREE.Vector3[] = [];

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / params.width + 0.5; // 0..1
    const v = pos.getY(i) / params.height + 0.5; // 0..1

    const taper = 1 - v * 0.24;
    const xBase = (u - 0.5) * params.width * taper;
    const yBase = v * params.height;

    const zBend =
      Math.sin(u * Math.PI) * params.curveZ +
      Math.pow(v, 1.45) * params.curveX * (u - 0.35) +
      Math.sin(v * Math.PI * 0.85) * params.curveZ * 0.65;

    const xBend = xBase + Math.sin(v * Math.PI * 0.65) * params.twist;

    pos.setXYZ(i, xBend, yBase, zBend);
  }

  geo.computeVertexNormals();
  const sailMesh = new THREE.Mesh(geo, glassMat);
  group.add(sailMesh);

  // Extract boundary ribs for architectural crispness
  for (let k = 0; k <= segU; k++) {
    const idxTop = segV * (segU + 1) + k;
    topEdgePoints.push(
      new THREE.Vector3(pos.getX(idxTop), pos.getY(idxTop), pos.getZ(idxTop))
    );
  }
  for (let k = 0; k <= segV; k++) {
    const idxL = k * (segU + 1);
    const idxR = k * (segU + 1) + segU;
    leftEdgePoints.push(
      new THREE.Vector3(pos.getX(idxL), pos.getY(idxL), pos.getZ(idxL))
    );
    rightEdgePoints.push(
      new THREE.Vector3(pos.getX(idxR), pos.getY(idxR), pos.getZ(idxR))
    );
  }

  for (const pts of [topEdgePoints, leftEdgePoints, rightEdgePoints]) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, 0.12, 8, false),
      ribMat
    );
    group.add(tube);
  }

  return group;
}

/**
 * Builds an extruded wall with semicircular arched portal openings.
 */
function createWallWithArches(
  length: number,
  height: number,
  thickness: number,
  archCenters: number[],
  archHalfWidth: number,
  springY: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  const halfLen = length / 2;
  shape.moveTo(-halfLen, 0);
  shape.lineTo(halfLen, 0);
  shape.lineTo(halfLen, height);
  shape.lineTo(-halfLen, height);
  shape.closePath();

  for (const cx of archCenters) {
    const hole = new THREE.Path();
    hole.moveTo(cx - archHalfWidth, 0);
    hole.lineTo(cx - archHalfWidth, springY);
    hole.absarc(cx, springY, archHalfWidth, Math.PI, 0, true);
    hole.lineTo(cx + archHalfWidth, 0);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 24
  });
  geo.translate(0, 0, -thickness / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

function createArchTrim(
  archHalfWidth: number,
  springY: number,
  material: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const jambGeo = new THREE.BoxGeometry(0.24, springY, 0.62);
  const leftJamb = new THREE.Mesh(jambGeo, material);
  leftJamb.position.set(-archHalfWidth - 0.1, springY / 2, 0);
  const rightJamb = new THREE.Mesh(jambGeo, material);
  rightJamb.position.set(archHalfWidth + 0.1, springY / 2, 0);

  const curvePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    curvePts.push(
      new THREE.Vector3(
        Math.cos(a) * (archHalfWidth + 0.08),
        springY + Math.sin(a) * (archHalfWidth + 0.08),
        0
      )
    );
  }
  const archCurve = new THREE.CatmullRomCurve3(curvePts);
  const archRing = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, 24, 0.12, 8, false),
    material
  );
  archRing.scale.set(1, 1, 2.4);

  g.add(leftJamb, rightJamb, archRing);
  return g;
}

export function buildMuseumWorld(
  textures: TextureBundle,
  initialQuality: GraphicsQuality
): WorldHandles {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared Architectural Materials
  const limestoneMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.limestone,
      roughness: 0.84,
      metalness: 0.04
    })
  );
  const whiteStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f0e8,
      roughness: 0.72,
      metalness: 0.04
    })
  );
  const alabasterWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5f2eb,
      roughness: 0.82,
      metalness: 0.02
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.28,
      metalness: 0.85
    })
  );
  const darkBronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262932,
      roughness: 0.4,
      metalness: 0.7
    })
  );
  const steelRibMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbec7d4,
      roughness: 0.35,
      metalness: 0.82
    })
  );
  const glassSailMat = track(
    new THREE.MeshPhysicalMaterial({
      map: textures.glassSail,
      transparent: true,
      opacity: 0.78,
      roughness: 0.16,
      metalness: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  const clearDoorGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8ebfa,
      transparent: true,
      opacity: 0.42,
      roughness: 0.1,
      metalness: 0.15,
      side: THREE.DoubleSide
    })
  );

  // =========================================================
  // SKY DOME & SUNLIGHT
  // =========================================================
  const skyDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(210, 32, 20)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.skyDome,
        side: THREE.BackSide
      })
    )
  );
  root.add(skyDome);

  const hemiLight = new THREE.HemisphereLight(0xfff9f0, 0xbdb3a3, 0.92);
  root.add(hemiLight);

  const sunDirectionalLight = new THREE.DirectionalLight(0xfff4df, 1.55);
  sunDirectionalLight.position.set(28, 46, 52);
  sunDirectionalLight.castShadow = initialQuality === 'high';
  sunDirectionalLight.shadow.mapSize.set(2048, 2048);
  sunDirectionalLight.shadow.camera.near = 5;
  sunDirectionalLight.shadow.camera.far = 160;
  sunDirectionalLight.shadow.camera.left = -55;
  sunDirectionalLight.shadow.camera.right = 55;
  sunDirectionalLight.shadow.camera.top = 55;
  sunDirectionalLight.shadow.camera.bottom = -55;
  sunDirectionalLight.shadow.bias = -0.0005;
  root.add(sunDirectionalLight);

  // =========================================================
  // PANEL 1: EXTERIOR COURTYARD PLAZA & DECONSTRUCTIVIST FACADE
  // =========================================================
  const plazaFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(116, 76)),
    limestoneMat
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(0, 0, 54);
  plazaFloor.receiveShadow = true;
  root.add(plazaFloor);

  // Subtle plaza perimeter stone curb walls
  const curbGeoH = track(new THREE.BoxGeometry(100, 0.5, 1.2));
  const farCurb = new THREE.Mesh(curbGeoH, whiteStoneMat);
  farCurb.position.set(0, 0.25, 75);
  root.add(farCurb);

  const curbGeoV = track(new THREE.BoxGeometry(1.2, 0.5, 62));
  for (const xPos of [-42, 42]) {
    const curb = new THREE.Mesh(curbGeoV, whiteStoneMat);
    curb.position.set(xPos, 0.25, 45);
    root.add(curb);
  }

  // Left Courtyard Exhibition Totem (matching Panel 1 left feature)
  const totemGroup = new THREE.Group();
  totemGroup.position.set(-11.3, 0, 28.8);
  totemGroup.rotation.y = 0.22;
  const totemBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.6, 0.35, 1.4)),
    whiteStoneMat
  );
  totemBase.position.y = 0.175;
  const totemBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 3.6, 0.45)),
    darkBronzeMat
  );
  totemBody.position.y = 2.15;
  totemBody.castShadow = true;
  const totemFace = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.9, 2.85)),
    track(new THREE.MeshBasicMaterial({ map: textures.totemPoster }))
  );
  totemFace.position.set(0, 2.25, 0.235);
  totemGroup.add(totemBase, totemBody, totemFace);
  root.add(totemGroup);

  // Low plaza stone benches
  for (const xPos of [-17, 17]) {
    for (const zPos of [34, 48]) {
      const bench = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.4, 0.52, 1.1)),
        whiteStoneMat
      );
      bench.position.set(xPos, 0.26, zPos);
      bench.castShadow = true;
      bench.receiveShadow = true;
      root.add(bench);
    }
  }

  // Monumental Exterior White Stone Facade at Z = 17 with Entrance Cutout
  const facadeShape = new THREE.Shape();
  facadeShape.moveTo(-22, 0);
  facadeShape.lineTo(22, 0);
  facadeShape.lineTo(22, 11.2);
  facadeShape.lineTo(-22, 11.2);
  facadeShape.closePath();

  const doorwayHole = new THREE.Path();
  doorwayHole.moveTo(-3.2, 0);
  doorwayHole.lineTo(-3.2, 4.75);
  doorwayHole.lineTo(3.2, 4.75);
  doorwayHole.lineTo(3.2, 0);
  doorwayHole.closePath();
  facadeShape.holes.push(doorwayHole);

  const facadeWall = new THREE.Mesh(
    track(
      new THREE.ExtrudeGeometry(facadeShape, {
        depth: 0.7,
        bevelEnabled: false
      })
    ),
    whiteStoneMat
  );
  facadeWall.position.set(0, 0, 16.65);
  facadeWall.castShadow = true;
  facadeWall.receiveShadow = true;
  root.add(facadeWall);

  // Flanking stepped white-stone exterior volumes (Panel 1 Gehry blocks)
  const extBlockConfigs: Array<[number, number, number, number, number, number, number]> = [
    [-25, 5.2, 11.8, 12, 10.4, 9, -0.08],
    [25, 5.2, 11.8, 12, 10.4, 9, 0.08],
    [-14, 7.2, 14.5, 11, 14.4, 5.5, 0.04],
    [14, 7.2, 14.5, 11, 14.4, 5.5, -0.04],
    [0, 11.8, 13.5, 14, 5.0, 5.5, 0]
  ];
  for (const [x, y, z, w, h, d, ry] of extBlockConfigs) {
    const block = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, h, d)),
      whiteStoneMat
    );
    block.position.set(x, y, z);
    block.rotation.y = ry;
    block.castShadow = true;
    block.receiveShadow = true;
    root.add(block);
  }

  // Sweeping Translucent Curved Glass Sails (Panel 1 Signature Silhouette)
  const sailConfigs: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    width: number;
    height: number;
    curveX: number;
    curveZ: number;
    twist: number;
  }> = [
    // Tall soaring central-left sail
    {
      pos: [-3.5, 4.5, 16.2],
      rot: [-0.14, 0.15, -0.1],
      width: 15,
      height: 21,
      curveX: 3.4,
      curveZ: 3.6,
      twist: 2.4
    },
    // Sweeping left outer canopy sail
    {
      pos: [-20.5, 3.2, 16.5],
      rot: [-0.24, 0.42, 0.16],
      width: 17,
      height: 15.5,
      curveX: -2.8,
      curveZ: 4.2,
      twist: -3.2
    },
    // Lower left undulating wing sail
    {
      pos: [-26.5, 1.8, 19.2],
      rot: [-0.32, 0.52, 0.2],
      width: 13,
      height: 10.5,
      curveX: -2.2,
      curveZ: 3.0,
      twist: -1.8
    },
    // Tall central-right curving sail
    {
      pos: [8.5, 4.8, 15.4],
      rot: [-0.18, -0.22, 0.12],
      width: 14,
      height: 18.5,
      curveX: 2.8,
      curveZ: 3.5,
      twist: -2.1
    },
    // Right geometric billowing sail
    {
      pos: [23.0, 2.5, 17.5],
      rot: [-0.28, -0.45, -0.18],
      width: 16,
      height: 13.5,
      curveX: 2.6,
      curveZ: 4.1,
      twist: 2.8
    },
    // Upper rear crown glass sail
    {
      pos: [0, 12.2, 7.0],
      rot: [-0.1, 0, 0.04],
      width: 24,
      height: 11.5,
      curveX: 1.5,
      curveZ: 3.8,
      twist: 1.2
    }
  ];

  for (const cfg of sailConfigs) {
    const sail = createGlassSailMesh(
      {
        width: cfg.width,
        height: cfg.height,
        curveX: cfg.curveX,
        curveZ: cfg.curveZ,
        twist: cfg.twist
      },
      glassSailMat,
      steelRibMat
    );
    sail.position.set(...cfg.pos);
    sail.rotation.set(...cfg.rot);
    root.add(sail);
  }

  // Refined Metallic Entrance Signage: "THE MUSEUM OF MY MEMORIES"
  const signBacking = new THREE.Mesh(
    track(new THREE.BoxGeometry(10.8, 1.72, 0.24)),
    darkBronzeMat
  );
  signBacking.position.set(0, 5.95, 17.42);
  root.add(signBacking);

  const signFace = new THREE.Mesh(
    track(new THREE.PlaneGeometry(10.5, 1.56)),
    track(
      new THREE.MeshStandardMaterial({
        map: textures.plazaSign,
        roughness: 0.34,
        metalness: 0.45
      })
    )
  );
  signFace.position.set(0, 5.95, 17.56);
  root.add(signFace);

  // Entrance canopy & uplights
  const entranceCanopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.8, 0.22, 2.4)),
    darkBronzeMat
  );
  entranceCanopy.position.set(0, 4.95, 18.2);
  root.add(entranceCanopy);

  // Grand Glass-and-Brass Double Doors
  const doorClickableMeshes: THREE.Mesh[] = [];
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-3.16, 0, 17.0);
  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(3.16, 0, 17.0);

  const buildDoorLeaf = (pivot: THREE.Group, dir: 1 | -1) => {
    const leafW = 3.12;
    const leafH = 4.68;
    const centerX = dir * (leafW / 2);

    const glassPane = new THREE.Mesh(
      track(new THREE.BoxGeometry(leafW - 0.16, leafH - 0.18, 0.06)),
      clearDoorGlassMat
    );
    glassPane.position.set(centerX, leafH / 2, 0);
    glassPane.userData.isEntranceDoor = true;
    doorClickableMeshes.push(glassPane);

    // Brass stiles & rails
    const topRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(leafW, 0.14, 0.11)),
      brassMat
    );
    topRail.position.set(centerX, leafH - 0.07, 0);
    const botRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(leafW, 0.24, 0.11)),
      brassMat
    );
    botRail.position.set(centerX, 0.12, 0);
    const outerStile = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, leafH, 0.11)),
      brassMat
    );
    outerStile.position.set(dir * 0.06, leafH / 2, 0);
    const innerStile = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.1, leafH, 0.11)),
      brassMat
    );
    innerStile.position.set(dir * (leafW - 0.05), leafH / 2, 0);

    // Push handle bar
    const handleBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.032, 1.25, 10)),
      brassMat
    );
    handleBar.position.set(dir * (leafW - 0.28), 1.35, 0.12);

    pivot.add(glassPane, topRail, botRail, outerStile, innerStile, handleBar);
  };

  buildDoorLeaf(leftDoorPivot, 1);
  buildDoorLeaf(rightDoorPivot, -1);
  root.add(leftDoorPivot, rightDoorPivot);

  // Warm Entrance Spill Light (intensifies smoothly on unlock!)
  const entranceSpillLight = new THREE.SpotLight(
    0xffd992,
    0.8,
    24,
    Math.PI * 0.35,
    0.65,
    1.1
  );
  entranceSpillLight.position.set(0, 4.3, 14.5);
  entranceSpillLight.target.position.set(0, 0, 23);
  root.add(entranceSpillLight, entranceSpillLight.target);

  const entranceSpillGlow = new THREE.Mesh(
    track(new THREE.CircleGeometry(6.5, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffdf99,
        transparent: true,
        opacity: 0.08,
        depthWrite: false
      })
    )
  );
  entranceSpillGlow.rotation.x = -Math.PI / 2;
  entranceSpillGlow.position.set(0, 0.02, 18.8);
  root.add(entranceSpillGlow);

  // =========================================================
  // PANEL 2: CENTRAL ROTUNDA FOYER (X: [-18,18], Z: [-13,13])
  // =========================================================
  const marbleFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.marble,
      roughness: 0.18,
      metalness: 0.12
    })
  );
  const rotundaFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(36.4, 26.4)),
    marbleFloorMat
  );
  rotundaFloor.rotation.x = -Math.PI / 2;
  rotundaFloor.receiveShadow = true;
  root.add(rotundaFloor);

  // Entrance Vestibule Floor & Walls (X: [-3.4, 3.4], Z: [13, 17])
  const vestibuleFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(6.8, 4.4)),
    marbleFloorMat
  );
  vestibuleFloor.rotation.x = -Math.PI / 2;
  vestibuleFloor.position.set(0, 0.002, 15);
  root.add(vestibuleFloor);

  for (const vx of [-3.4, 3.4]) {
    const vWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.4, 5.2, 4.2)),
      alabasterWallMat
    );
    vWall.position.set(vx, 2.6, 15);
    root.add(vWall);
  }
  const vCeil = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.2, 0.4, 4.4)),
    alabasterWallMat
  );
  vCeil.position.set(0, 4.95, 15);
  root.add(vCeil);

  // Rotunda Perimeter Walls with True Arches
  // North wall (Z = -13): NW Arch at X = -10.5, NE Arch at X = +10.5
  const northWall = createWallWithArches(
    36.4,
    12.5,
    0.6,
    [-10.5, 10.5],
    3.2,
    3.4,
    alabasterWallMat
  );
  northWall.position.set(0, 0, -13);
  root.add(northWall);

  // South wall (Z = +13): Rectangular entrance vestibule opening X in [-3.2, 3.2]
  const southShape = new THREE.Shape();
  southShape.moveTo(-18.2, 0);
  southShape.lineTo(18.2, 0);
  southShape.lineTo(18.2, 12.5);
  southShape.lineTo(-18.2, 12.5);
  southShape.closePath();
  const sHole = new THREE.Path();
  sHole.moveTo(-3.2, 0);
  sHole.lineTo(-3.2, 4.8);
  sHole.lineTo(3.2, 4.8);
  sHole.lineTo(3.2, 0);
  sHole.closePath();
  southShape.holes.push(sHole);
  const southWall = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(southShape, { depth: 0.6, bevelEnabled: false })),
    alabasterWallMat
  );
  southWall.position.set(0, 0, 12.7);
  root.add(southWall);

  // West wall (X = -18): Wing 1 Arch at Z = 0
  const westWall = createWallWithArches(
    26.4,
    12.5,
    0.6,
    [0],
    3.2,
    3.4,
    alabasterWallMat
  );
  westWall.rotation.y = Math.PI / 2;
  westWall.position.set(-18, 0, 0);
  root.add(westWall);

  // East wall (X = +18): Wing 4 Arch at Z = 0
  const eastWall = createWallWithArches(
    26.4,
    12.5,
    0.6,
    [0],
    3.2,
    3.4,
    alabasterWallMat
  );
  eastWall.rotation.y = -Math.PI / 2;
  eastWall.position.set(18, 0, 0);
  root.add(eastWall);

  // Brushed Brass Arch Trims & Overhead Wing Signage Plaques
  const portalSpecs: Array<{
    pos: [number, number, number];
    rotY: number;
    title: string;
    subtitle: string;
    accent: string;
    stripTo: [number, number];
    stripColor: number;
  }> = [
    {
      pos: [-17.6, 0, 0],
      rotY: Math.PI / 2,
      title: 'WING I • FAMILY MEMORIES',
      subtitle: 'Royal Burgundy • Oak • Antique Gold',
      accent: '#C59B27',
      stripTo: [-17.5, 0],
      stripColor: 0xc59b27
    },
    {
      pos: [-10.5, 0, -12.6],
      rotY: 0,
      title: 'WING II • LOVE & SPECIAL MOMENTS',
      subtitle: 'Rose Gold • Warm Blush • Champagne',
      accent: '#E8B4B8',
      stripTo: [-10.5, -12.5],
      stripColor: 0xe8b4b8
    },
    {
      pos: [10.5, 0, -12.6],
      rotY: 0,
      title: 'WING III • FRIENDS & CELEBRATIONS',
      subtitle: 'Electric Cyan • Deep Violet • Obsidian',
      accent: '#00F0FF',
      stripTo: [10.5, -12.5],
      stripColor: 0x00f0ff
    },
    {
      pos: [17.6, 0, 0],
      rotY: -Math.PI / 2,
      title: 'WING IV • MY LIFE JOURNEY',
      subtitle: 'Amber Sunlight • Terracotta • Birch',
      accent: '#E09F3E',
      stripTo: [17.5, 0],
      stripColor: 0xe09f3e
    }
  ];

  // Central Brass Compass Medallion on Marble Floor
  const medallionRing = new THREE.Mesh(
    track(new THREE.RingGeometry(2.6, 2.95, 48)),
    brassMat
  );
  medallionRing.rotation.x = -Math.PI / 2;
  medallionRing.position.set(0, 0.015, 0);
  const innerMedallion = new THREE.Mesh(
    track(new THREE.RingGeometry(0.95, 1.15, 36)),
    brassMat
  );
  innerMedallion.rotation.x = -Math.PI / 2;
  innerMedallion.position.set(0, 0.015, 0);
  root.add(medallionRing, innerMedallion);

  for (const p of portalSpecs) {
    const trim = createArchTrim(3.2, 3.4, brassMat);
    trim.position.set(...p.pos);
    trim.rotation.y = p.rotY;
    root.add(trim);

    // Overhead Signage Board above arch
    const signTex = track(createWingSignTexture(p.title, p.subtitle, p.accent));
    const signMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(5.6, 1.18)),
      track(new THREE.MeshBasicMaterial({ map: signTex }))
    );
    const signGroup = new THREE.Group();
    signGroup.position.set(p.pos[0], 7.45, p.pos[2]);
    signGroup.rotation.y = p.rotY;
    signMesh.position.z = 0.25;
    const signFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.78, 1.32, 0.14)),
      brassMat
    );
    signFrame.position.z = 0.16;
    signGroup.add(signFrame, signMesh);
    root.add(signGroup);

    // Glowing Floor Directional Strip radiating from central rosette to each portal
    const dx = p.stripTo[0];
    const dz = p.stripTo[1];
    const dist = Math.hypot(dx, dz);
    const startOffset = 2.85;
    const stripLen = Math.max(1, dist - startOffset);
    const strip = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.24, stripLen)),
      track(
        new THREE.MeshBasicMaterial({
          color: p.stripColor,
          transparent: true,
          opacity: 0.78
        })
      )
    );
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = Math.atan2(-dx, -dz);
    const midFrac = (startOffset + stripLen * 0.5) / dist;
    strip.position.set(dx * midFrac, 0.014, dz * midFrac);
    root.add(strip);
  }

  // Classical White Columns & Upper Mezzanine Cornice/Balustrade (Panel 2)
  const colPositions: Array<[number, number]> = [
    [-16.4, -11.4],
    [-4.8, -11.4],
    [4.8, -11.4],
    [16.4, -11.4],
    [-16.4, -5.5],
    [16.4, -5.5],
    [-16.4, 5.5],
    [16.4, 5.5],
    [-16.4, 11.4],
    [-5.2, 11.4],
    [5.2, 11.4],
    [16.4, 11.4]
  ];
  const colShaftGeo = track(new THREE.BoxGeometry(0.95, 11.4, 0.95));
  const colCapGeo = track(new THREE.BoxGeometry(1.32, 0.45, 1.32));
  for (const [cx, cz] of colPositions) {
    const shaft = new THREE.Mesh(colShaftGeo, whiteStoneMat);
    shaft.position.set(cx, 5.8, cz);
    shaft.castShadow = true;
    const base = new THREE.Mesh(colCapGeo, whiteStoneMat);
    base.position.set(cx, 0.225, cz);
    const cap = new THREE.Mesh(colCapGeo, whiteStoneMat);
    cap.position.set(cx, 11.75, cz);
    const brassRing = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.06, 0.14, 1.06)),
      brassMat
    );
    brassRing.position.set(cx, 11.42, cz);
    root.add(shaft, base, cap, brassRing);
  }

  // Mezzanine visual balustrade ledge along Rotunda perimeter (Y = 6.2)
  for (const zLedge of [-12.15, 12.15]) {
    const ledge = new THREE.Mesh(
      track(new THREE.BoxGeometry(35.2, 0.26, 1.1)),
      whiteStoneMat
    );
    ledge.position.set(0, 6.45, zLedge);
    const rail = new THREE.Mesh(
      track(new THREE.BoxGeometry(34.6, 0.08, 0.08)),
      darkBronzeMat
    );
    rail.position.set(0, 7.25, zLedge + (zLedge < 0 ? 0.45 : -0.45));
    root.add(ledge, rail);
  }

  // Rotunda Coffered Daylight Skylight Grid (Y = 12.5)
  const rotundaRoof = new THREE.Mesh(
    track(new THREE.BoxGeometry(36.8, 0.5, 26.8)),
    alabasterWallMat
  );
  rotundaRoof.position.set(0, 12.75, 0);
  // Open skylight glow panel below roof
  const skylightPanel = new THREE.Mesh(
    track(new THREE.PlaneGeometry(24, 17)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.skylight
      })
    )
  );
  skylightPanel.rotation.x = Math.PI / 2;
  skylightPanel.position.set(0, 12.42, 0);
  root.add(rotundaRoof, skylightPanel);

  // Rotunda Central Marble Plinth & Golden Armillary Sculpture (Panel 2)
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.75, 1.35, 1.75)),
    whiteStoneMat
  );
  plinth.position.set(0, 0.675, -5.5);
  plinth.castShadow = true;
  const sculpture = new THREE.Mesh(
    track(new THREE.TorusKnotGeometry(0.62, 0.14, 80, 14)),
    brassMat
  );
  sculpture.position.set(0, 2.35, -5.5);
  sculpture.castShadow = true;
  root.add(plinth, sculpture);

  // Rotunda flanking travertine benches
  for (const bx of [-10, 10]) {
    const bench = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.2, 0.52, 1.15)),
      whiteStoneMat
    );
    bench.position.set(bx, 0.26, 5.6);
    bench.castShadow = true;
    root.add(bench);
  }

  // Rotunda Warm Daylight Fill
  const rotundaLight = new THREE.PointLight(0xfff6e5, 2.2, 42, 1.0);
  rotundaLight.position.set(0, 10.6, 0);
  root.add(rotundaLight);

  // =========================================================
  // PANEL 3: WING 1 — FAMILY MEMORIES (Burgundy, Oak & Gold)
  // =========================================================
  const burgundyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4a1525,
      roughness: 0.78,
      metalness: 0.04
    })
  );
  const w1FloorMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.herringboneOak,
      roughness: 0.42,
      metalness: 0.06
    })
  );
  const w1Floor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(30, 22.5)),
    w1FloorMat
  );
  w1Floor.rotation.x = -Math.PI / 2;
  w1Floor.position.set(-32.2, 0.002, 0);
  w1Floor.receiveShadow = true;
  root.add(w1Floor);

  // Wing 1 Corridor (X: [-23, -18], Z: [-3.2, 3.2])
  for (const cz of [-3.2, 3.2]) {
    const cWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.4, 5.8, 0.4)),
      burgundyMat
    );
    cWall.position.set(-20.5, 2.9, cz);
    root.add(cWall);
  }
  const w1CorridorCeil = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 0.4, 6.8)),
    alabasterWallMat
  );
  w1CorridorCeil.position.set(-20.5, 6.0, 0);
  root.add(w1CorridorCeil);

  // Wing 1 Room Walls (X: [-47, -23], Z: [-11, 11], Height: 7.4)
  const w1West = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.5, 7.4, 22.4)),
    burgundyMat
  );
  w1West.position.set(-47.15, 3.7, 0);
  const w1North = new THREE.Mesh(
    track(new THREE.BoxGeometry(24.4, 7.4, 0.5)),
    burgundyMat
  );
  w1North.position.set(-35, 3.7, -11.15);
  const w1South = new THREE.Mesh(
    track(new THREE.BoxGeometry(24.4, 7.4, 0.5)),
    burgundyMat
  );
  w1South.position.set(-35, 3.7, 11.15);
  const w1East = createWallWithArches(22.4, 7.4, 0.5, [0], 3.2, 3.4, burgundyMat);
  w1East.rotation.y = Math.PI / 2;
  w1East.position.set(-23, 0, 0);

  // Cream ceiling & perimeter crown molding strips
  const w1Ceil = new THREE.Mesh(
    track(new THREE.PlaneGeometry(24.4, 22.4)),
    alabasterWallMat
  );
  w1Ceil.rotation.x = Math.PI / 2;
  w1Ceil.position.set(-35, 7.36, 0);
  // Crisp white wainscoting crown molding strips
  const crownWest = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 1.35, 22)),
    alabasterWallMat
  );
  crownWest.position.set(-46.88, 6.68, 0);
  const crownNorth = new THREE.Mesh(
    track(new THREE.BoxGeometry(24, 1.35, 0.24)),
    alabasterWallMat
  );
  crownNorth.position.set(-35, 6.68, -10.88);
  const crownSouth = crownNorth.clone();
  crownSouth.position.set(-35, 6.68, 10.88);

  // Exterior white stone cladding on Wing 1 South face so Plaza sightlines stay cohesive
  const w1ExtCladding = new THREE.Mesh(
    track(new THREE.BoxGeometry(24.8, 7.8, 0.3)),
    whiteStoneMat
  );
  w1ExtCladding.position.set(-35, 3.9, 11.45);
  w1ExtCladding.castShadow = true;
  root.add(
    w1West,
    w1North,
    w1South,
    w1East,
    w1Ceil,
    crownWest,
    crownNorth,
    crownSouth,
    w1ExtCladding
  );

  // Brass track lighting rail along salon wall + museum bench (Panel 3)
  const trackRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 0.1, 18.5)),
    brassMat
  );
  trackRail.position.set(-44.6, 6.1, 0);
  root.add(trackRail);

  for (let tz = -7.5; tz <= 7.5; tz += 3.0) {
    const can = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.08, 0.1, 0.28, 10)),
      brassMat
    );
    can.position.set(-44.75, 5.95, tz);
    can.rotation.z = 0.6;
    root.add(can);
  }

  const w1Bench = new THREE.Group();
  w1Bench.position.set(-35, 0, 0);
  const w1Cushion = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.25, 0.18, 3.2)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b261c, roughness: 0.65 }))
  );
  w1Cushion.position.y = 0.48;
  w1Cushion.castShadow = true;
  const w1LegGeo = track(new THREE.BoxGeometry(0.12, 0.42, 0.12));
  for (const lx of [-0.48, 0.48]) {
    for (const lz of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(w1LegGeo, darkBronzeMat);
      leg.position.set(lx, 0.21, lz);
      w1Bench.add(leg);
    }
  }
  w1Bench.add(w1Cushion);
  root.add(w1Bench);

  const w1Light = new THREE.PointLight(0xffdfb0, 2.2, 34, 1.1);
  w1Light.position.set(-37, 6.2, 0);
  const w1SalonWash = new THREE.PointLight(0xffe6bd, 1.6, 22, 1.2);
  w1SalonWash.position.set(-43.5, 4.9, 0);
  root.add(w1Light, w1SalonWash);

  // =========================================================
  // PANEL 4: WING 2 — LOVE & SPECIAL MOMENTS (Curved Rose Blush)
  // =========================================================
  const blushWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4dede,
      roughness: 0.72,
      metalness: 0.04
    })
  );
  const roseGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8b4b8,
      roughness: 0.26,
      metalness: 0.78
    })
  );
  const paleOakMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.paleOak,
      roughness: 0.44,
      metalness: 0.05
    })
  );

  // Corridor (X: [-13.7, -7.3], Z: [-18.5, -13])
  const w2CorrFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(6.8, 7.0)),
    paleOakMat
  );
  w2CorrFloor.rotation.x = -Math.PI / 2;
  w2CorrFloor.position.set(-10.5, 0.002, -16.0);
  root.add(w2CorrFloor);
  for (const cx of [-13.7, -7.3]) {
    const wall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.4, 5.4, 6.2)),
      blushWallMat
    );
    wall.position.set(cx, 2.7, -15.8);
    root.add(wall);
  }
  const w2CorrCeil = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.8, 0.3, 6.2)),
    blushWallMat
  );
  w2CorrCeil.position.set(-10.5, 5.4, -15.8);
  root.add(w2CorrCeil);

  // Curved Circular Pavilion centered at (-10.5, -30.0), R = 11.5
  const w2Cx = -10.5;
  const w2Cz = -30.0;
  const w2R = 11.5;

  const w2Floor = new THREE.Mesh(
    track(new THREE.CircleGeometry(w2R + 0.3, 56)),
    paleOakMat
  );
  w2Floor.rotation.x = -Math.PI / 2;
  w2Floor.position.set(w2Cx, 0.002, w2Cz);
  w2Floor.receiveShadow = true;
  root.add(w2Floor);

  const openHalfAngle = 0.282; // matches corridor X in [-13.7, -7.3] at R=11.5
  const curvedWallGeo = track(
    new THREE.CylinderGeometry(
      w2R,
      w2R,
      5.4,
      64,
      1,
      true,
      openHalfAngle,
      Math.PI * 2 - openHalfAngle * 2
    )
  );
  const curvedWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4dede,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide
    })
  );
  const w2CurvedWall = new THREE.Mesh(curvedWallGeo, curvedWallMat);
  w2CurvedWall.position.set(w2Cx, 2.7, w2Cz);
  root.add(w2CurvedWall);

  // Lowered smooth blush ceiling & concealed warm cove light ring (Panel 4)
  const w2Ceil = new THREE.Mesh(
    track(new THREE.CircleGeometry(w2R + 0.3, 56)),
    blushWallMat
  );
  w2Ceil.rotation.x = Math.PI / 2;
  w2Ceil.position.set(w2Cx, 5.38, w2Cz);
  root.add(w2Ceil);

  const coveGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe4df
    })
  );
  const w2CoveRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(w2R - 0.35, 0.075, 10, 64)),
    coveGlowMat
  );
  w2CoveRing.rotation.x = Math.PI / 2;
  w2CoveRing.position.set(w2Cx, 5.26, w2Cz);
  const w2TrackRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(w2R - 1.6, 0.035, 8, 56)),
    darkBronzeMat
  );
  w2TrackRing.rotation.x = Math.PI / 2;
  w2TrackRing.position.set(w2Cx, 5.15, w2Cz);
  root.add(w2CoveRing, w2TrackRing);

  // Central Minimalist Pedestal with Spotlight Floor Halo (Panel 4)
  const w2Pedestal = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.2, 1.15, 1.2)),
    new THREE.MeshStandardMaterial({ color: 0xfff8f8, roughness: 0.55 })
  );
  w2Pedestal.position.set(w2Cx, 0.575, w2Cz);
  w2Pedestal.castShadow = true;
  const w2RoseOrnament = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.32, 2)),
    roseGoldMat
  );
  w2RoseOrnament.position.set(w2Cx, 1.58, w2Cz);
  const w2FloorHalo = new THREE.Mesh(
    track(new THREE.CircleGeometry(2.6, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xffd7c2,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      })
    )
  );
  w2FloorHalo.rotation.x = -Math.PI / 2;
  w2FloorHalo.position.set(w2Cx, 0.015, w2Cz);
  root.add(w2Pedestal, w2RoseOrnament, w2FloorHalo);

  const w2Light = new THREE.PointLight(0xffdeda, 2.3, 30, 1.0);
  w2Light.position.set(w2Cx, 4.7, w2Cz);
  root.add(w2Light);

  // =========================================================
  // PANEL 5: WING 3 — FRIENDS & CELEBRATIONS (Cyan, Violet & Obsidian)
  // =========================================================
  const obsidianMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x12141d,
      roughness: 0.36,
      metalness: 0.45
    })
  );
  const obsidianFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.obsidianTile,
      color: 0x151924,
      roughness: 0.14,
      metalness: 0.72
    })
  );
  const cyanEmissiveMat = track(
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  const violetEmissiveMat = track(
    new THREE.MeshBasicMaterial({ color: 0x7b2cbf })
  );

  // Corridor (X: [7.3, 13.7], Z: [-18.5, -13])
  const w3CorrFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(6.8, 6.2)),
    obsidianFloorMat
  );
  w3CorrFloor.rotation.x = -Math.PI / 2;
  w3CorrFloor.position.set(10.5, 0.002, -15.8);
  root.add(w3CorrFloor);

  for (const cx of [7.3, 13.7]) {
    const wall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.4, 5.8, 6.2)),
      obsidianMat
    );
    wall.position.set(cx, 2.9, -15.8);
    const strip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 0.08, 5.8)),
      cx < 10 ? cyanEmissiveMat : violetEmissiveMat
    );
    strip.position.set(cx + (cx < 10 ? 0.21 : -0.21), 0.12, -15.8);
    root.add(wall, strip);
  }
  const w3CorrCeil = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.8, 0.3, 6.2)),
    obsidianMat
  );
  w3CorrCeil.position.set(10.5, 5.8, -15.8);
  root.add(w3CorrCeil);

  // Wing 3 Floor (Reflector in High mode + Fallback obsidian in Lite mode)
  const w3FloorGeo = track(new THREE.PlaneGeometry(22.2, 26.2));
  const wing3FallbackFloor = new THREE.Mesh(w3FloorGeo, obsidianFloorMat);
  wing3FallbackFloor.rotation.x = -Math.PI / 2;
  wing3FallbackFloor.position.set(14.5, 0.002, -31.5);
  root.add(wing3FallbackFloor);

  let wing3Reflector: Reflector | null = null;
  if (typeof window !== 'undefined') {
    wing3Reflector = new Reflector(w3FloorGeo, {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x333c4f
    });
    wing3Reflector.rotation.x = -Math.PI / 2;
    wing3Reflector.position.set(14.5, 0.004, -31.5);
    wing3Reflector.visible = initialQuality === 'high';
    root.add(wing3Reflector);
  }

  const wing3GlassOverlay = new THREE.Mesh(
    w3FloorGeo,
    track(
      new THREE.MeshStandardMaterial({
        color: 0x0b0e17,
        transparent: true,
        opacity: 0.62,
        roughness: 0.12,
        metalness: 0.75,
        depthWrite: false
      })
    )
  );
  wing3GlassOverlay.rotation.x = -Math.PI / 2;
  wing3GlassOverlay.position.set(14.5, 0.008, -31.5);
  wing3GlassOverlay.visible = initialQuality === 'high';
  root.add(wing3GlassOverlay);

  // Wing 3 Walls (X: [3.5, 25.5], Z: [-44.5, -18.5], H = 7.6)
  const w3West = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.4, 7.6, 26.2)),
    obsidianMat
  );
  w3West.position.set(3.45, 3.8, -31.5);
  const w3East = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.4, 7.6, 26.2)),
    obsidianMat
  );
  w3East.position.set(25.55, 3.8, -31.5);
  const w3North = new THREE.Mesh(
    track(new THREE.BoxGeometry(22.4, 7.6, 0.4)),
    obsidianMat
  );
  w3North.position.set(14.5, 3.8, -44.6);

  // South wall of Wing 3 with opening at X in [7.3, 13.7] (offset -4.0 from center 14.5)
  const w3South = createWallWithArches(22.4, 7.6, 0.4, [-4.0], 3.2, 3.4, obsidianMat);
  w3South.position.set(14.5, 0, -18.5);
  root.add(w3West, w3East, w3North, w3South);

  // Wing 3 Bright Luminous Cyan-Tinted Sky Ceiling Frame + Perimeter Neon Strips (Panel 5)
  const w3CeilGlow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(18.5, 22.0)),
    track(new THREE.MeshBasicMaterial({ color: 0xdff8ff }))
  );
  w3CeilGlow.rotation.x = Math.PI / 2;
  w3CeilGlow.position.set(14.5, 7.55, -31.5);
  root.add(w3CeilGlow);

  // Baseboard & Ceiling Cyan/Violet Neon Strips
  const neonBaseWest = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.09, 25.5)),
    cyanEmissiveMat
  );
  neonBaseWest.position.set(3.68, 0.08, -31.5);
  const neonBaseEast = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.09, 25.5)),
    violetEmissiveMat
  );
  neonBaseEast.position.set(25.32, 0.08, -31.5);
  const neonBaseNorth = new THREE.Mesh(
    track(new THREE.BoxGeometry(21.6, 0.09, 0.08)),
    cyanEmissiveMat
  );
  neonBaseNorth.position.set(14.5, 0.08, -44.35);
  root.add(neonBaseWest, neonBaseEast, neonBaseNorth);

  // 3 Freestanding Edge-Lit Translucent Glass Monolith Partitions (Panel 5)
  const monolithGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x99d9ff,
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.2
    })
  );
  const monolithPositions: Array<[number, number]> = [
    [15.2, -25.0],
    [10.8, -32.0],
    [16.2, -38.8]
  ];
  for (const [mx, mz] of monolithPositions) {
    const mono = new THREE.Group();
    mono.position.set(mx, 0, mz);
    const slab = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.2, 5.1, 0.24)),
      monolithGlassMat
    );
    slab.position.y = 2.65;
    const base = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.4, 0.16, 0.44)),
      obsidianMat
    );
    base.position.y = 0.08;
    const leftEdge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 5.15, 0.28)),
      cyanEmissiveMat
    );
    leftEdge.position.set(-2.12, 2.65, 0);
    const rightEdge = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.07, 5.15, 0.28)),
      violetEmissiveMat
    );
    rightEdge.position.set(2.12, 2.65, 0);
    const topEdge = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.3, 0.07, 0.28)),
      cyanEmissiveMat
    );
    topEdge.position.set(0, 5.22, 0);
    mono.add(slab, base, leftEdge, rightEdge, topEdge);
    root.add(mono);
  }

  // Faceted Chrome Geometric Seating Cubes (Panel 5)
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0d8e8,
      roughness: 0.18,
      metalness: 0.92
    })
  );
  const cubeSeat1 = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.72, 1.15)),
    chromeMat
  );
  cubeSeat1.position.set(19.5, 0.36, -28.3);
  cubeSeat1.rotation.y = 0.45;
  const cubeSeat2 = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.72, 0)),
    chromeMat
  );
  cubeSeat2.position.set(8.3, 0.55, -35.3);
  root.add(cubeSeat1, cubeSeat2);

  const w3CyanLight = new THREE.PointLight(0x00f0ff, 2.2, 28, 1.1);
  w3CyanLight.position.set(10, 5.6, -27);
  const w3VioletLight = new THREE.PointLight(0xa34ef2, 2.2, 28, 1.1);
  w3VioletLight.position.set(19, 5.6, -37);
  root.add(w3CyanLight, w3VioletLight);

  // =========================================================
  // PANEL 6: WING 4 — MY LIFE JOURNEY (Warm Amber, Birch & Sunbeams)
  // =========================================================
  const pavilionWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfaf6f0,
      roughness: 0.76,
      metalness: 0.02
    })
  );
  const birchFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.birchHerringbone,
      roughness: 0.44,
      metalness: 0.04
    })
  );
  const birchWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9b382,
      roughness: 0.52,
      metalness: 0.04
    })
  );
  const terracottaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc96d44,
      roughness: 0.65,
      metalness: 0.05
    })
  );

  // Corridor (X: [18, 23], Z: [-3.2, 3.2])
  const w4CorrFloor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.6, 6.6)),
    birchFloorMat
  );
  w4CorrFloor.rotation.x = -Math.PI / 2;
  w4CorrFloor.position.set(20.5, 0.002, 0);
  root.add(w4CorrFloor);

  for (const cz of [-3.2, 3.2]) {
    const wall = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.4, 6.0, 0.4)),
      pavilionWallMat
    );
    wall.position.set(20.5, 3.0, cz);
    root.add(wall);
  }
  const w4CorrCeil = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 0.4, 6.8)),
    pavilionWallMat
  );
  w4CorrCeil.position.set(20.5, 6.1, 0);
  root.add(w4CorrCeil);

  // Wing 4 Pavilion Floor (X: [23, 49], Z: [-12, 12], Height = 8.2)
  const w4Floor = new THREE.Mesh(
    track(new THREE.PlaneGeometry(26.4, 24.4)),
    birchFloorMat
  );
  w4Floor.rotation.x = -Math.PI / 2;
  w4Floor.position.set(36.0, 0.002, 0);
  w4Floor.receiveShadow = true;
  root.add(w4Floor);

  // Wing 4 Perimeter Walls (lower solid gallery height 5.6m + clerestory windows above!)
  const w4North = new THREE.Mesh(
    track(new THREE.BoxGeometry(26.4, 5.8, 0.45)),
    pavilionWallMat
  );
  w4North.position.set(36, 2.9, -12.1);
  const w4South = new THREE.Mesh(
    track(new THREE.BoxGeometry(26.4, 5.8, 0.45)),
    pavilionWallMat
  );
  w4South.position.set(36, 2.9, 12.1);
  const w4East = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.45, 5.8, 24.4)),
    pavilionWallMat
  );
  w4East.position.set(49.1, 2.9, 0);
  const w4West = createWallWithArches(
    24.4,
    8.2,
    0.45,
    [0],
    3.2,
    3.4,
    pavilionWallMat
  );
  w4West.rotation.y = -Math.PI / 2;
  w4West.position.set(23, 0, 0);
  const w4ExtCladding = new THREE.Mesh(
    track(new THREE.BoxGeometry(26.8, 6.0, 0.28)),
    whiteStoneMat
  );
  w4ExtCladding.position.set(36, 3.0, 12.38);
  w4ExtCladding.castShadow = true;
  root.add(w4North, w4South, w4East, w4West, w4ExtCladding);

  // Clerestory bright sky strips above North, South, East walls (Y: 5.8..8.2)
  const clerestoryMat = track(
    new THREE.MeshBasicMaterial({ color: 0xe6f4ff })
  );
  for (const cz of [-12.05, 12.05]) {
    const glass = new THREE.Mesh(
      track(new THREE.PlaneGeometry(25.6, 2.3)),
      clerestoryMat
    );
    glass.position.set(36, 6.95, cz);
    glass.rotation.y = cz < 0 ? 0 : Math.PI;
    root.add(glass);
  }
  const eastClerestory = new THREE.Mesh(
    track(new THREE.PlaneGeometry(23.6, 2.3)),
    clerestoryMat
  );
  eastClerestory.position.set(49.02, 6.95, 0);
  eastClerestory.rotation.y = -Math.PI / 2;
  root.add(eastClerestory);

  // Coffered Birch Skylight Grid overhead (Panel 6)
  const w4SkyCeil = new THREE.Mesh(
    track(new THREE.PlaneGeometry(26.2, 24.2)),
    track(new THREE.MeshBasicMaterial({ map: textures.skylight }))
  );
  w4SkyCeil.rotation.x = Math.PI / 2;
  w4SkyCeil.position.set(36, 8.2, 0);
  root.add(w4SkyCeil);

  for (let bx = 26; bx <= 46; bx += 5) {
    const beam = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.48, 0.55, 24)),
      birchWoodMat
    );
    beam.position.set(bx, 7.92, 0);
    root.add(beam);
  }
  for (let bz = -9; bz <= 9; bz += 4.5) {
    const beam = new THREE.Mesh(
      track(new THREE.BoxGeometry(26, 0.55, 0.48)),
      birchWoodMat
    );
    beam.position.set(36, 7.92, bz);
    root.add(beam);
  }

  // Geometric Amber Sunbeam Patches cast across Birch Floor (Panel 6 signature look!)
  const sunPatchMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffdf99,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    })
  );
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const patch = new THREE.Mesh(
        track(new THREE.PlaneGeometry(3.8, 3.2)),
        sunPatchMat
      );
      patch.rotation.x = -Math.PI / 2;
      patch.rotation.z = -0.18;
      patch.position.set(29.5 + col * 5.8, 0.014, -5.6 + row * 5.4);
      root.add(patch);
    }
  }

  // 2 Freestanding Pavilion Divider Walls (Panel 6)
  const div1 = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.36, 4.6, 5.8)),
    pavilionWallMat
  );
  div1.position.set(34.5, 2.3, -5.1);
  div1.castShadow = true;
  const div2 = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.36, 4.6, 5.8)),
    pavilionWallMat
  );
  div2.position.set(41.2, 2.3, 5.1);
  div2.castShadow = true;
  root.add(div1, div2);

  // Warm Terracotta & Birch Gallery Bench
  const w4Bench = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 0.48, 1.05)),
    terracottaMat
  );
  w4Bench.position.set(33.7, 0.24, 5.15);
  w4Bench.castShadow = true;
  root.add(w4Bench);

  const w4Light = new THREE.PointLight(0xffe5b8, 2.4, 38, 1.0);
  w4Light.position.set(36, 7.2, 0);
  root.add(w4Light);

  return {
    root,
    leftDoorPivot,
    rightDoorPivot,
    doorClickableMeshes,
    entranceSpillLight,
    entranceSpillGlow,
    wing3Reflector,
    wing3FallbackFloor,
    wing3GlassOverlay,
    animatedSculpture: sculpture,
    sunDirectionalLight,
    setQuality: (quality: GraphicsQuality) => {
      const isHigh = quality === 'high';
      sunDirectionalLight.castShadow = isHigh;
      if (wing3Reflector) {
        wing3Reflector.visible = isHigh;
      }
      wing3GlassOverlay.visible = isHigh;
      wing3FallbackFloor.visible = !isHigh;
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    }
  };
}
