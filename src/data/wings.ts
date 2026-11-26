import type { GalleryWingId, WingId, WingMetadata } from '../types/museum';

export const WING_METADATA: Record<WingId, WingMetadata> = {
  plaza: {
    id: 'plaza',
    shortLabel: 'Plaza',
    name: 'Courtyard Plaza',
    subtitle: 'Sunlit Limestone Forecourt',
    accentHex: '#D4AF37',
    secondaryHex: '#E5DEC9',
    description:
      'A wide limestone courtyard facing sweeping translucent glass sails and the grand bronze-trimmed entrance.',
    teleportPos: [0, 0, 48],
    teleportYaw: 0,
    requiresUnlock: false
  },
  rotunda: {
    id: 'rotunda',
    shortLabel: 'Foyer',
    name: 'Central Rotunda Foyer',
    subtitle: 'Alabaster, Brass & Skylight',
    accentHex: '#D4AF37',
    secondaryHex: '#F5F2EB',
    description:
      'Classical white columns beneath a coffered daylight skylight with glowing marble floor guides branching to all four wings.',
    teleportPos: [0, 0, 8],
    teleportYaw: 0,
    requiresUnlock: true
  },
  family: {
    id: 'family',
    shortLabel: 'Family',
    name: 'Wing I — Family Memories',
    subtitle: 'Royal Burgundy, Oak & Antique Gold',
    accentHex: '#C59B27',
    secondaryHex: '#4A1525',
    description:
      'A classic salon-style gallery dressed in deep burgundy, herringbone oak parquet, and ornate gold portrait frames.',
    teleportPos: [-27, 0, 0],
    teleportYaw: Math.PI / 2,
    requiresUnlock: true
  },
  love: {
    id: 'love',
    shortLabel: 'Love',
    name: 'Wing II — Love & Special Moments',
    subtitle: 'Rose Gold, Blush & Champagne Cream',
    accentHex: '#E8B4B8',
    secondaryHex: '#FFF5F5',
    description:
      'An intimate curved architectural walkway bathed in warm cove lighting, pale oak, and slender rose-gold frames.',
    teleportPos: [-10.5, 0, -21.5],
    teleportYaw: 0,
    requiresUnlock: true
  },
  friends: {
    id: 'friends',
    shortLabel: 'Friends',
    name: 'Wing III — Friends & Celebrations',
    subtitle: 'Electric Cyan, Violet & Obsidian Glass',
    accentHex: '#00F0FF',
    secondaryHex: '#7B2CBF',
    description:
      'A sleek obsidian hall featuring glowing edge-lit glass partition monoliths, reflective floors, and floating chrome frames.',
    teleportPos: [10.5, 0, -20.5],
    teleportYaw: 0,
    requiresUnlock: true
  },
  journey: {
    id: 'journey',
    shortLabel: 'Journey',
    name: 'Wing IV — My Life Journey',
    subtitle: 'Amber Sunlight, Terracotta & Birch',
    accentHex: '#E09F3E',
    secondaryHex: '#FAF6F0',
    description:
      'An airy sunlit pavilion with coffered skylights casting geometric beams across birch floors and freestanding gallery bays.',
    teleportPos: [26.5, 0, 0],
    teleportYaw: -Math.PI / 2,
    requiresUnlock: true
  }
};

export const WING_ORDER: WingId[] = [
  'plaza',
  'rotunda',
  'family',
  'love',
  'friends',
  'journey'
];

export const GALLERY_WING_ORDER: GalleryWingId[] = [
  'family',
  'love',
  'friends',
  'journey'
];

export const GUIDED_TOUR_STOPS: Array<{
  wing: WingId;
  pos: [number, number, number];
  yaw: number;
  caption: string;
}> = [
  {
    wing: 'rotunda',
    pos: [0, 0, 6.5],
    yaw: 0,
    caption:
      'Welcome inside the Central Rotunda Foyer. Follow the glowing marble floor lines toward any of the four wings.'
  },
  {
    wing: 'family',
    pos: [-32.5, 0, 0],
    yaw: Math.PI / 2,
    caption:
      'Wing I: Family Memories — rich burgundy walls and herringbone oak framing a salon cluster of ornate antique gold portraits.'
  },
  {
    wing: 'love',
    pos: [-10.5, 0, -26],
    yaw: 0,
    caption:
      'Wing II: Love & Special Moments — trace the curved champagne walkway softly lit by concealed warm cove illumination.'
  },
  {
    wing: 'friends',
    pos: [12.5, 0, -22.5],
    yaw: -0.25,
    caption:
      'Wing III: Friends & Celebrations — weave between electric cyan and violet edge-lit glass monoliths above obsidian reflections.'
  },
  {
    wing: 'journey',
    pos: [30.5, 0, 0],
    yaw: -Math.PI / 2,
    caption:
      'Wing IV: My Life Journey & Personal Favorites — bask in coffered skylight sunbeams across warm birch and museum-grade alcoves.'
  }
];

