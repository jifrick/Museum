export type WingId =
  | 'plaza'
  | 'rotunda'
  | 'family'
  | 'love'
  | 'friends'
  | 'journey';

export type GalleryWingId = 'family' | 'love' | 'friends' | 'journey';

export type FrameStyle =
  | 'ornate-gold'
  | 'rose-gold'
  | 'chrome-obsidian'
  | 'museum-birch';

export type CameraMode = 'third-person' | 'first-person';
export type GraphicsQuality = 'high' | 'lite';

export interface FrameSlot {
  id: string;
  slotLabel: string;
  wing: GalleryWingId;
  title: string;
  date: string;
  story: string;
  imageDataUrl: string | null;
  position: [number, number, number];
  rotationY: number;
  width: number;
  height: number;
  frameStyle: FrameStyle;
  updatedAt?: string;
}

export interface WingMetadata {
  id: WingId;
  shortLabel: string;
  name: string;
  subtitle: string;
  accentHex: string;
  secondaryHex: string;
  description: string;
  teleportPos: [number, number, number];
  teleportYaw: number;
  requiresUnlock: boolean;
}

export interface AuthResult {
  ok: boolean;
  reason?: string;
}

export type AuthProviderFn = (passcode: string) => Promise<boolean> | boolean;

export interface MuseumAuthAPI {
  readonly version: string;
  isUnlocked: () => boolean;
  verifyPasscode: (passcode: string) => Promise<AuthResult>;
  demoUnlock: () => AuthResult;
  lock: () => void;
  setProvider: (provider: AuthProviderFn | null) => void;
  setPasscodeHash: (sha256Hex: string | null) => void;
  subscribe: (listener: (unlocked: boolean) => void) => () => void;
}

export interface MuseumConfigExport {
  version: number;
  museumName: string;
  exportedAt: string;
  slots: Array<{
    id: string;
    wing: GalleryWingId;
    title: string;
    date: string;
    story: string;
    imageDataUrl: string | null;
    updatedAt?: string;
  }>;
}

declare global {
  interface Window {
    MuseumAuth: MuseumAuthAPI;
  }
}

