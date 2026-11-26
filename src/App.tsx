import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { museumAuth } from './core/auth';
import { ProceduralAudioEngine } from './core/audio';
import {
  clearSavedSlots,
  exportMuseumConfig,
  loadSavedSlots,
  parseImportedMuseumConfig,
  persistSlots
} from './core/storage';
import { GUIDED_TOUR_STOPS } from './data/wings';
import { MuseumEngine } from './three/MuseumEngine';
import type {
  CameraMode,
  FrameSlot,
  GraphicsQuality,
  WingId
} from './types/museum';
import { CuratorToolbar } from './components/CuratorToolbar';
import { ExhibitModal } from './components/ExhibitModal';
import { HUD } from './components/HUD';
import { MobileControls } from './components/MobileControls';
import { PasscodeModal } from './components/PasscodeModal';

function detectMobileDefault(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.innerWidth <= 820
  );
}

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MuseumEngine | null>(null);
  const audioRef = useRef<ProceduralAudioEngine | null>(null);

  const [slots, setSlots] = useState<Record<string, FrameSlot>>(() =>
    loadSavedSlots()
  );
  const [currentWing, setCurrentWing] = useState<WingId>('plaza');
  const [unlocked, setUnlocked] = useState<boolean>(() => museumAuth.isUnlocked());
  const [passcodeOpen, setPasscodeOpen] = useState(false);
  const [doorTransitioning, setDoorTransitioning] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<FrameSlot | null>(null);
  const [curatorMode, setCuratorMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('third-person');
  const [quality, setQuality] = useState<GraphicsQuality>(() =>
    detectMobileDefault() ? 'lite' : 'high'
  );
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() =>
    detectMobileDefault()
  );
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.55);
  const [tourIndex, setTourIndex] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Keep auth subscription synced cleanly
  useEffect(() => {
    return museumAuth.subscribe((next) => {
      setUnlocked(next);
    });
  }, []);

  // Initialize Three.js WebGL Engine + Procedural Audio Engine
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const audio = new ProceduralAudioEngine();
    audioRef.current = audio;

    const engine = new MuseumEngine(
      container,
      slots,
      quality,
      audio,
      {
        onWingChange: (wing) => setCurrentWing(wing),
        onProximityChange: (inProximity) => {
          if (inProximity && !museumAuth.isUnlocked()) {
            setPasscodeOpen(true);
          }
        },
        onDoorTransitionChange: (active) => setDoorTransitioning(active),
        onDoorClick: () => {
          if (!museumAuth.isUnlocked()) {
            setPasscodeOpen(true);
          }
        },
        onFrameSelect: (slotId) => {
          setSelectedSlotId(slotId);
        },
        onHoverSlotChange: (slot) => {
          setHoveredSlot(slot);
        }
      }
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
    // Initial mount only; slot/quality changes sync via dedicated methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lock 3D keyboard movement while a modal is open
  useEffect(() => {
    engineRef.current?.setInputLocked(
      passcodeOpen || selectedSlotId !== null
    );
  }, [passcodeOpen, selectedSlotId]);

  const handleUnlocked = useCallback(() => {
    setPasscodeOpen(false);
    setUnlocked(true);
    engineRef.current?.unlockAndEnter();
  }, []);

  const handleApproachEntrance = useCallback(() => {
    if (unlocked) {
      engineRef.current?.teleportTo('rotunda');
      return;
    }
    engineRef.current?.approachEntrance();
  }, [unlocked]);

  const handleSelectWing = useCallback(
    (wing: WingId) => {
      if (wing !== 'plaza' && !unlocked) {
        setPasscodeOpen(true);
        return;
      }
      setTourIndex(null);
      setSelectedSlotId(null);
      engineRef.current?.teleportTo(wing);
    },
    [unlocked]
  );

  const handleReturnFoyer = useCallback(() => {
    setTourIndex(null);
    setSelectedSlotId(null);
    engineRef.current?.teleportTo('rotunda');
  }, []);

  const handleExitMuseum = useCallback(() => {
    setTourIndex(null);
    setSelectedSlotId(null);
    museumAuth.lock();
    setUnlocked(false);
    engineRef.current?.lockAndExitToPlaza();
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next = prev === 'third-person' ? 'first-person' : 'third-person';
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleToggleQuality = useCallback(() => {
    setQuality((prev) => {
      const next = prev === 'high' ? 'lite' : 'high';
      engineRef.current?.setGraphicsQuality(next);
      showToast(
        next === 'high'
          ? 'Graphics Quality: High (Reflections & Shadows Enabled)'
          : 'Graphics Quality: Lite (Optimized for Mobile 60fps)'
      );
      return next;
    });
  }, [showToast]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((vol: number) => {
    setVolume(vol);
    if (audioRef.current) {
      if (vol > 0 && audioRef.current.isMuted()) {
        audioRef.current.setMuted(false);
        setMuted(false);
      }
      audioRef.current.setVolume(vol);
    }
  }, []);

  const handleSaveSlot = useCallback(
    (updated: FrameSlot) => {
      setSlots((prev) => {
        const next = { ...prev, [updated.id]: updated };
        const res = persistSlots(next);
        if (!res.ok && res.error) {
          showToast(res.error);
        }
        engineRef.current?.syncSlots(next, updated.id);
        return next;
      });
    },
    [showToast]
  );

  const handleCloseExhibit = useCallback(() => {
    setSelectedSlotId(null);
    engineRef.current?.clearFocus();
  }, []);

  const orderedWingSlots = useMemo(() => {
    if (!selectedSlotId || !slots[selectedSlotId]) return [];
    const targetWing = slots[selectedSlotId].wing;
    return Object.values(slots).filter((s) => s.wing === targetWing);
  }, [selectedSlotId, slots]);

  const handleNavigateSlot = useCallback(
    (direction: -1 | 1) => {
      if (!selectedSlotId || orderedWingSlots.length === 0) return;
      const idx = orderedWingSlots.findIndex((s) => s.id === selectedSlotId);
      const nextIdx =
        (idx + direction + orderedWingSlots.length) % orderedWingSlots.length;
      const nextSlot = orderedWingSlots[nextIdx];
      setSelectedSlotId(nextSlot.id);
      engineRef.current?.focusSlot(nextSlot.id);
    },
    [orderedWingSlots, selectedSlotId]
  );

  const handleExportJson = useCallback(() => {
    const json = exportMuseumConfig(slots);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'museum-of-my-memories-config.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Museum configuration JSON exported.');
  }, [slots, showToast]);

  const handleImportJson = useCallback(
    (jsonText: string) => {
      try {
        const { slots: next, updatedCount } = parseImportedMuseumConfig(
          jsonText,
          slots
        );
        setSlots(next);
        persistSlots(next);
        engineRef.current?.syncSlots(next);
        showToast(`Imported ${updatedCount} frame slot configurations.`);
      } catch {
        showToast('Invalid JSON config file.');
      }
    },
    [slots, showToast]
  );

  const handleResetAll = useCallback(() => {
    const fresh = clearSavedSlots();
    setSlots(fresh);
    engineRef.current?.syncSlots(fresh);
    showToast('All frames restored to empty archival linen slots.');
  }, [showToast]);

  const jumpToTourStop = useCallback((idx: number) => {
    const stop = GUIDED_TOUR_STOPS[idx];
    if (!stop) return;
    setSelectedSlotId(null);
    setTourIndex(idx);
    engineRef.current?.teleportTo(stop.wing, stop.pos, stop.yaw);
  }, []);

  const handleStartTour = useCallback(() => {
    jumpToTourStop(0);
  }, [jumpToTourStop]);

  const handleTourStep = useCallback(
    (delta: -1 | 1) => {
      if (tourIndex === null) {
        jumpToTourStop(0);
        return;
      }
      const next =
        (tourIndex + delta + GUIDED_TOUR_STOPS.length) %
        GUIDED_TOUR_STOPS.length;
      jumpToTourStop(next);
    },
    [jumpToTourStop, tourIndex]
  );

  const activeSlot = selectedSlotId ? slots[selectedSlotId] ?? null : null;

  return (
    <main className="museum-app">
      <div ref={hostRef} className="museum-canvas-host" />

      <HUD
        currentWing={currentWing}
        unlocked={unlocked}
        doorTransitioning={doorTransitioning}
        cameraMode={cameraMode}
        curatorMode={curatorMode}
        quality={quality}
        muted={muted}
        volume={volume}
        hoveredSlot={hoveredSlot}
        tourIndex={tourIndex}
        showTouchPad={showTouchPad}
        onSelectWing={handleSelectWing}
        onApproachEntrance={handleApproachEntrance}
        onSkipDoorAnimation={() => engineRef.current?.skipDoorAnimation()}
        onReturnFoyer={handleReturnFoyer}
        onExitMuseum={handleExitMuseum}
        onToggleCameraMode={handleToggleCameraMode}
        onToggleCuratorMode={() => setCuratorMode((prev) => !prev)}
        onToggleQuality={handleToggleQuality}
        onToggleMute={handleToggleMute}
        onVolumeChange={handleVolumeChange}
        onStartTour={handleStartTour}
        onTourStep={handleTourStep}
        onStopTour={() => setTourIndex(null)}
        onToggleTouchPad={() => setShowTouchPad((prev) => !prev)}
      />

      <CuratorToolbar
        visible={curatorMode}
        slots={slots}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetAll={handleResetAll}
      />

      <MobileControls
        visible={showTouchPad && !passcodeOpen && !selectedSlotId}
        onMove={(x, y) => engineRef.current?.setVirtualJoystick(x, y)}
      />

      <PasscodeModal
        isOpen={passcodeOpen}
        onUnlocked={handleUnlocked}
        onDismiss={() => setPasscodeOpen(false)}
      />

      <ExhibitModal
        slot={activeSlot}
        curatorMode={curatorMode}
        onClose={handleCloseExhibit}
        onSaveSlot={handleSaveSlot}
        onNavigateSlot={handleNavigateSlot}
      />

      {toastMsg && (
        <div
          className="glass-panel-gold"
          style={{
            position: 'absolute',
            top: '76px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: '999px',
            fontSize: '0.82rem',
            zIndex: 50
          }}
        >
          {toastMsg}
        </div>
      )}
    </main>
  );
};

export default App;

