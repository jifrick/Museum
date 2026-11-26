import React from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  DoorOpen,
  Eye,
  FastForward,
  Gamepad2,
  Home,
  Lock,
  LogOut,
  Pencil,
  Sliders,
  Sparkles,
  User,
  Volume2,
  VolumeX
} from 'lucide-react';
import type {
  CameraMode,
  FrameSlot,
  GraphicsQuality,
  WingId
} from '../types/museum';
import { GUIDED_TOUR_STOPS, WING_METADATA, WING_ORDER } from '../data/wings';

interface HUDProps {
  currentWing: WingId;
  unlocked: boolean;
  doorTransitioning: boolean;
  cameraMode: CameraMode;
  curatorMode: boolean;
  quality: GraphicsQuality;
  muted: boolean;
  volume: number;
  hoveredSlot: FrameSlot | null;
  tourIndex: number | null;
  showTouchPad: boolean;
  onSelectWing: (wing: WingId) => void;
  onApproachEntrance: () => void;
  onSkipDoorAnimation: () => void;
  onReturnFoyer: () => void;
  onExitMuseum: () => void;
  onToggleCameraMode: () => void;
  onToggleCuratorMode: () => void;
  onToggleQuality: () => void;
  onToggleMute: () => void;
  onVolumeChange: (vol: number) => void;
  onStartTour: () => void;
  onTourStep: (delta: -1 | 1) => void;
  onStopTour: () => void;
  onToggleTouchPad: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  currentWing,
  unlocked,
  doorTransitioning,
  cameraMode,
  curatorMode,
  quality,
  muted,
  volume,
  hoveredSlot,
  tourIndex,
  showTouchPad,
  onSelectWing,
  onApproachEntrance,
  onSkipDoorAnimation,
  onReturnFoyer,
  onExitMuseum,
  onToggleCameraMode,
  onToggleCuratorMode,
  onToggleQuality,
  onToggleMute,
  onVolumeChange,
  onStartTour,
  onTourStep,
  onStopTour,
  onToggleTouchPad
}) => {
  const activeWing = WING_METADATA[currentWing];
  const tourStop =
    tourIndex !== null ? GUIDED_TOUR_STOPS[tourIndex] ?? null : null;

  return (
    <>
      <header className="hud-top">
        <div className="glass-panel location-pill">
          <span
            className="location-dot"
            style={{
              backgroundColor: activeWing.accentHex,
              color: activeWing.accentHex
            }}
          />
          <div className="location-text">
            <span className="location-title">{activeWing.name}</span>
            <span className="location-sub">{activeWing.subtitle}</span>
          </div>
        </div>

        <nav className="glass-panel wing-selector-bar" aria-label="Gallery Wings">
          {WING_ORDER.map((id) => {
            const meta = WING_METADATA[id];
            const isLocked = meta.requiresUnlock && !unlocked;
            return (
              <button
                key={id}
                type="button"
                className={`wing-btn ${currentWing === id ? 'active' : ''}`}
                onClick={() => onSelectWing(id)}
                title={
                  isLocked
                    ? `Unlock entrance to visit ${meta.name}`
                    : `Jump to ${meta.name}`
                }
              >
                {isLocked && <Lock size={12} />}
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="glass-panel hud-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleCameraMode}
            title="Switch between 3rd-Person Avatar and 1st-Person View"
          >
            {cameraMode === 'third-person' ? <User size={14} /> : <Eye size={14} />}
            <span className="btn-label-desktop">
              {cameraMode === 'third-person' ? '3rd Person' : '1st Person'}
            </span>
          </button>

          <button
            type="button"
            className={`icon-btn ${curatorMode ? 'active-gold' : ''}`}
            onClick={onToggleCuratorMode}
            title="Toggle Owner / Curator Edit Mode"
          >
            <Pencil size={14} />
            <span className="btn-label-desktop">
              {curatorMode ? 'Curator On' : 'Curator'}
            </span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleQuality}
            title="Toggle Graphics Quality (High vs Lite Mobile)"
          >
            <Sliders size={14} />
            <span className="btn-label-desktop">
              {quality === 'high' ? 'High' : 'Lite'}
            </span>
          </button>

          <button
            type="button"
            className={`icon-btn ${showTouchPad ? 'active-gold' : ''}`}
            onClick={onToggleTouchPad}
            title="Toggle On-Screen Virtual Thumbstick"
          >
            <Gamepad2 size={14} />
          </button>

          <div className="audio-control">
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleMute}
              title={muted ? 'Play Ambient Music & Footsteps' : 'Mute Audio'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="volume-slider"
              aria-label="Audio volume"
            />
          </div>
        </div>
      </header>

      {hoveredSlot && (
        <div className="glass-panel hover-tooltip">
          {hoveredSlot.slotLabel} • {hoveredSlot.title}
        </div>
      )}

      <div className="hud-bottom">
        {tourStop && tourIndex !== null && (
          <div className="glass-panel-gold tour-card">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span
                style={{
                  fontSize: '0.7rem',
                  color: '#ecd078',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  fontWeight: 600
                }}
              >
                Guided Tour • Stop {tourIndex + 1} of {GUIDED_TOUR_STOPS.length}
              </span>
              <p className="tour-caption">{tourStop.caption}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onTourStep(-1)}
                aria-label="Previous tour stop"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onTourStep(1)}
                aria-label="Next tour stop"
              >
                <ChevronRight size={15} />
              </button>
              <button type="button" className="icon-btn" onClick={onStopTour}>
                End
              </button>
            </div>
          </div>
        )}

        <div className="bottom-cta-row">
          {doorTransitioning && (
            <button
              type="button"
              className="primary-cta"
              onClick={onSkipDoorAnimation}
            >
              <FastForward size={16} />
              Skip Animation
            </button>
          )}

          {!unlocked && !doorTransitioning && (
            <button
              type="button"
              className="primary-cta"
              onClick={onApproachEntrance}
            >
              <DoorOpen size={17} />
              Approach Entrance
              <ArrowRight size={16} />
            </button>
          )}

          {unlocked && !doorTransitioning && (
            <>
              {currentWing !== 'rotunda' && (
                <button
                  type="button"
                  className="secondary-cta"
                  onClick={onReturnFoyer}
                >
                  <Home size={15} />
                  Return to Foyer
                </button>
              )}

              {tourIndex === null ? (
                <button
                  type="button"
                  className="primary-cta"
                  onClick={onStartTour}
                  style={{ padding: '9px 16px', fontSize: '0.84rem' }}
                >
                  <Compass size={15} />
                  Guided Tour
                </button>
              ) : (
                <button
                  type="button"
                  className="secondary-cta"
                  onClick={() => onTourStep(1)}
                >
                  <Sparkles size={15} />
                  Next Wing
                </button>
              )}

              <button
                type="button"
                className="secondary-cta"
                onClick={onExitMuseum}
              >
                <LogOut size={15} />
                Exit Museum
              </button>
            </>
          )}
        </div>

        <div className="controls-hint">
          {unlocked
            ? 'WASD / Arrows: Walk • Drag: Look • Scroll: Zoom • Click Any Frame to View or Curate'
            : 'WASD / Arrows: Walk Across Plaza • Drag: Look • Walk Near or Click Entrance Doors to Unlock'}
        </div>
      </div>
    </>
  );
};

