import type { FrameSlot } from '../types/museum';

function makeWing2CurvedSlots(): FrameSlot[] {
  const cx = -10.5;
  const cz = -30.0;
  const wallRadius = 11.35;
  // 10 frames evenly distributed along the 300-degree curved gallery wall (leaving ~60 deg South entrance clear)
  const anglesDeg = [
    121.5, 154.5, 187.5, 220.5, 253.5, 286.5, 319.5, 352.5, 25.5, 58.5
  ];

  return anglesDeg.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const x = cx + wallRadius * Math.cos(rad);
    const z = cz + wallRadius * Math.sin(rad);
    const rotY = Math.atan2(-Math.cos(rad), -Math.sin(rad));
    const slotNum = String(idx + 1).padStart(2, '0');
    const isPortrait = idx % 2 === 0;

    return {
      id: `L-${slotNum}`,
      slotLabel: `Slot L-${slotNum}`,
      wing: 'love',
      title: `Love Memory ${slotNum}`,
      date: '',
      story: '',
      imageDataUrl: null,
      position: [Number(x.toFixed(3)), 2.25, Number(z.toFixed(3))],
      rotationY: Number(rotY.toFixed(4)),
      width: isPortrait ? 1.55 : 1.95,
      height: isPortrait ? 2.0 : 1.5,
      frameStyle: 'rose-gold'
    };
  });
}

function makeWing1FamilySlots(): FrameSlot[] {
  // Salon-style multi-frame cluster on the deep burgundy walls (Panel 3)
  const salonLayout: Array<{
    id: string;
    pos: [number, number, number];
    rotY: number;
    w: number;
    h: number;
  }> = [
    // West main salon feature wall (X = -46.84, facing +X)
    { id: 'F-01', pos: [-46.84, 3.65, -7.2], rotY: Math.PI / 2, w: 1.95, h: 1.45 },
    { id: 'F-02', pos: [-46.84, 1.85, -7.2], rotY: Math.PI / 2, w: 1.65, h: 1.45 },
    { id: 'F-03', pos: [-46.84, 4.1, -4.3], rotY: Math.PI / 2, w: 2.35, h: 1.55 },
    { id: 'F-04', pos: [-46.84, 2.05, -4.3], rotY: Math.PI / 2, w: 1.9, h: 1.65 },
    { id: 'F-05', pos: [-46.84, 3.65, -1.2], rotY: Math.PI / 2, w: 2.45, h: 1.85 },
    { id: 'F-06', pos: [-46.84, 1.68, -1.2], rotY: Math.PI / 2, w: 1.75, h: 1.35 },
    { id: 'F-07', pos: [-46.84, 3.85, 2.1], rotY: Math.PI / 2, w: 2.25, h: 1.75 },
    { id: 'F-08', pos: [-46.84, 1.75, 2.1], rotY: Math.PI / 2, w: 2.1, h: 1.5 },
    { id: 'F-09', pos: [-46.84, 3.65, 5.4], rotY: Math.PI / 2, w: 1.8, h: 2.1 },
    { id: 'F-10', pos: [-46.84, 1.75, 5.4], rotY: Math.PI / 2, w: 1.65, h: 1.35 },
    // North burgundy wall (Z = -10.84, facing +Z)
    { id: 'F-11', pos: [-40.5, 2.45, -10.84], rotY: 0, w: 2.4, h: 1.85 },
    { id: 'F-12', pos: [-35.0, 2.55, -10.84], rotY: 0, w: 1.85, h: 2.2 },
    { id: 'F-13', pos: [-29.5, 2.45, -10.84], rotY: 0, w: 2.35, h: 1.8 },
    // South burgundy wall (Z = 10.84, facing -Z)
    { id: 'F-14', pos: [-40.5, 2.45, 10.84], rotY: Math.PI, w: 2.4, h: 1.85 },
    { id: 'F-15', pos: [-35.0, 2.55, 10.84], rotY: Math.PI, w: 1.85, h: 2.2 },
    { id: 'F-16', pos: [-29.5, 2.45, 10.84], rotY: Math.PI, w: 2.35, h: 1.8 }
  ];

  return salonLayout.map((item) => ({
    id: item.id,
    slotLabel: `Slot ${item.id}`,
    wing: 'family',
    title: `Family Portrait ${item.id.slice(2)}`,
    date: '',
    story: '',
    imageDataUrl: null,
    position: item.pos,
    rotationY: item.rotY,
    width: item.w,
    height: item.h,
    frameStyle: 'ornate-gold'
  }));
}

function makeWing3FriendsSlots(): FrameSlot[] {
  // Contemporary floating chrome-and-obsidian frames on edge-lit glass monoliths & side walls (Panel 5)
  const layout: Array<{
    id: string;
    pos: [number, number, number];
    rotY: number;
    w: number;
    h: number;
  }> = [
    // Monolith A (15.2, 0, -25.0) front (+Z) and back (-Z)
    { id: 'C-01', pos: [15.2, 2.5, -24.83], rotY: 0, w: 2.2, h: 1.75 },
    { id: 'C-02', pos: [15.2, 2.5, -25.17], rotY: Math.PI, w: 2.2, h: 1.75 },
    // Monolith B (10.8, 0, -32.0) front (+Z) and back (-Z)
    { id: 'C-03', pos: [10.8, 2.5, -31.83], rotY: 0, w: 2.2, h: 1.75 },
    { id: 'C-04', pos: [10.8, 2.5, -32.17], rotY: Math.PI, w: 2.2, h: 1.75 },
    // Monolith C (16.2, 0, -38.8) front (+Z) and back (-Z)
    { id: 'C-05', pos: [16.2, 2.5, -38.63], rotY: 0, w: 2.2, h: 1.75 },
    { id: 'C-06', pos: [16.2, 2.5, -38.97], rotY: Math.PI, w: 2.2, h: 1.75 },
    // West obsidian wall (X = 3.64, facing +X)
    { id: 'C-07', pos: [3.64, 2.35, -24.5], rotY: Math.PI / 2, w: 2.3, h: 1.65 },
    { id: 'C-08', pos: [3.64, 2.35, -31.5], rotY: Math.PI / 2, w: 2.3, h: 1.65 },
    { id: 'C-09', pos: [3.64, 2.35, -38.5], rotY: Math.PI / 2, w: 2.3, h: 1.65 },
    // East obsidian wall (X = 25.36, facing -X)
    { id: 'C-10', pos: [25.36, 2.35, -24.5], rotY: -Math.PI / 2, w: 2.3, h: 1.65 },
    { id: 'C-11', pos: [25.36, 2.35, -31.5], rotY: -Math.PI / 2, w: 2.3, h: 1.65 },
    { id: 'C-12', pos: [25.36, 2.35, -38.5], rotY: -Math.PI / 2, w: 2.3, h: 1.65 }
  ];

  return layout.map((item) => ({
    id: item.id,
    slotLabel: `Slot ${item.id}`,
    wing: 'friends',
    title: `Celebration Moment ${item.id.slice(2)}`,
    date: '',
    story: '',
    imageDataUrl: null,
    position: item.pos,
    rotationY: item.rotY,
    width: item.w,
    height: item.h,
    frameStyle: 'chrome-obsidian'
  }));
}

function makeWing4JourneySlots(): FrameSlot[] {
  // Large museum-grade frames across sunlit perimeter walls & freestanding divider walls (Panel 6)
  const layout: Array<{
    id: string;
    pos: [number, number, number];
    rotY: number;
    w: number;
    h: number;
  }> = [
    // North sunlit wall (Z = -11.84, facing +Z)
    { id: 'J-01', pos: [28.5, 2.4, -11.84], rotY: 0, w: 2.9, h: 2.1 },
    { id: 'J-02', pos: [36.0, 2.4, -11.84], rotY: 0, w: 2.4, h: 2.1 },
    { id: 'J-03', pos: [43.5, 2.4, -11.84], rotY: 0, w: 2.9, h: 2.1 },
    // South sunlit wall (Z = 11.84, facing -Z)
    { id: 'J-04', pos: [28.5, 2.4, 11.84], rotY: Math.PI, w: 2.9, h: 2.1 },
    { id: 'J-05', pos: [36.0, 2.4, 11.84], rotY: Math.PI, w: 2.4, h: 2.1 },
    { id: 'J-06', pos: [43.5, 2.4, 11.84], rotY: Math.PI, w: 2.9, h: 2.1 },
    // East focal wall (X = 48.84, facing -X)
    { id: 'J-07', pos: [48.84, 2.45, -4.6], rotY: -Math.PI / 2, w: 3.1, h: 2.2 },
    { id: 'J-08', pos: [48.84, 2.45, 4.6], rotY: -Math.PI / 2, w: 3.1, h: 2.2 },
    // Freestanding Divider Wall 1 (X = 34.5, Z in [-8.0, -2.2])
    { id: 'J-09', pos: [34.28, 2.35, -5.1], rotY: -Math.PI / 2, w: 2.5, h: 1.9 },
    { id: 'J-10', pos: [34.72, 2.35, -5.1], rotY: Math.PI / 2, w: 2.5, h: 1.9 },
    // Freestanding Divider Wall 2 (X = 41.2, Z in [2.2, 8.0])
    { id: 'J-11', pos: [40.98, 2.35, 5.1], rotY: -Math.PI / 2, w: 2.5, h: 1.9 },
    { id: 'J-12', pos: [41.42, 2.35, 5.1], rotY: Math.PI / 2, w: 2.5, h: 1.9 }
  ];

  return layout.map((item) => ({
    id: item.id,
    slotLabel: `Slot ${item.id}`,
    wing: 'journey',
    title: `Milestone Archive ${item.id.slice(2)}`,
    date: '',
    story: '',
    imageDataUrl: null,
    position: item.pos,
    rotationY: item.rotY,
    width: item.w,
    height: item.h,
    frameStyle: 'museum-birch'
  }));
}

export function createDefaultSlots(): Record<string, FrameSlot> {
  const all: FrameSlot[] = [
    ...makeWing1FamilySlots(),
    ...makeWing2CurvedSlots(),
    ...makeWing3FriendsSlots(),
    ...makeWing4JourneySlots()
  ];

  const map: Record<string, FrameSlot> = {};
  for (const slot of all) {
    map[slot.id] = slot;
  }
  return map;
}

