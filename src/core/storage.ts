import { createDefaultSlots } from '../data/slots.ts';
import type { FrameSlot, MuseumConfigExport } from '../types/museum';

const STORAGE_KEY = 'museum_of_memories_slots_v1';

export function loadSavedSlots(): Record<string, FrameSlot> {
  const base = createDefaultSlots();
  if (typeof window === 'undefined' || !window.localStorage) {
    return base;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<
      string,
      Partial<Pick<FrameSlot, 'title' | 'date' | 'story' | 'imageDataUrl' | 'updatedAt'>>
    >;

    for (const [id, patch] of Object.entries(parsed)) {
      const target = base[id];
      if (!target || !patch || typeof patch !== 'object') continue;
      base[id] = {
        ...target,
        title: typeof patch.title === 'string' ? patch.title : target.title,
        date: typeof patch.date === 'string' ? patch.date : target.date,
        story: typeof patch.story === 'string' ? patch.story : target.story,
        imageDataUrl:
          typeof patch.imageDataUrl === 'string' || patch.imageDataUrl === null
            ? patch.imageDataUrl
            : target.imageDataUrl,
        updatedAt: typeof patch.updatedAt === 'string' ? patch.updatedAt : target.updatedAt
      };
    }
  } catch {
    // Ignore corrupted storage and return clean default slots
  }
  return base;
}

export function persistSlots(slots: Record<string, FrameSlot>): {
  ok: boolean;
  error?: string;
} {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: true };
  }

  const compact: Record<string, unknown> = {};
  for (const [id, slot] of Object.entries(slots)) {
    const hasCustomText =
      slot.date.trim().length > 0 ||
      slot.story.trim().length > 0 ||
      slot.imageDataUrl !== null ||
      slot.updatedAt !== undefined;
    if (hasCustomText) {
      compact[id] = {
        title: slot.title,
        date: slot.date,
        story: slot.story,
        imageDataUrl: slot.imageDataUrl,
        updatedAt: slot.updatedAt
      };
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Browser storage quota reached. Export your JSON configuration to save all high-res memories safely.'
    };
  }
}

export function clearSavedSlots(): Record<string, FrameSlot> {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return createDefaultSlots();
}

export async function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.85
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas unavailable for image resizing.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function exportMuseumConfig(slots: Record<string, FrameSlot>): string {
  const payload: MuseumConfigExport = {
    version: 1,
    museumName: 'The Museum of My Memories',
    exportedAt: new Date().toISOString(),
    slots: Object.values(slots).map((s) => ({
      id: s.id,
      wing: s.wing,
      title: s.title,
      date: s.date,
      story: s.story,
      imageDataUrl: s.imageDataUrl,
      updatedAt: s.updatedAt
    }))
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedMuseumConfig(
  jsonText: string,
  currentSlots: Record<string, FrameSlot>
): { slots: Record<string, FrameSlot>; updatedCount: number } {
  const parsed = JSON.parse(jsonText) as Partial<MuseumConfigExport>;
  if (!parsed || !Array.isArray(parsed.slots)) {
    throw new Error('Invalid museum config JSON: missing slots array.');
  }

  const next: Record<string, FrameSlot> = { ...currentSlots };
  let updatedCount = 0;

  for (const entry of parsed.slots) {
    if (!entry || typeof entry.id !== 'string' || !next[entry.id]) continue;
    const target = next[entry.id];
    next[entry.id] = {
      ...target,
      title: typeof entry.title === 'string' ? entry.title : target.title,
      date: typeof entry.date === 'string' ? entry.date : target.date,
      story: typeof entry.story === 'string' ? entry.story : target.story,
      imageDataUrl:
        typeof entry.imageDataUrl === 'string' || entry.imageDataUrl === null
          ? entry.imageDataUrl
          : target.imageDataUrl,
      updatedAt:
        typeof entry.updatedAt === 'string'
          ? entry.updatedAt
          : new Date().toISOString()
    };
    updatedCount += 1;
  }

  return { slots: next, updatedCount };
}
