import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  Save,
  Trash2,
  X
} from 'lucide-react';
import type { FrameSlot } from '../types/museum';
import { WING_METADATA } from '../data/wings';
import { compressImageFile } from '../core/storage';

interface ExhibitModalProps {
  slot: FrameSlot | null;
  curatorMode: boolean;
  onClose: () => void;
  onSaveSlot: (updated: FrameSlot) => void;
  onNavigateSlot: (direction: -1 | 1) => void;
}

export const ExhibitModal: React.FC<ExhibitModalProps> = ({
  slot,
  curatorMode,
  onClose,
  onSaveSlot,
  onNavigateSlot
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [story, setStory] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!slot) return;
    setTitle(slot.title);
    setDate(slot.date);
    setStory(slot.story);
    setImageDataUrl(slot.imageDataUrl);
    setStatusNote(null);
  }, [slot]);

  if (!slot) return null;

  const wingInfo = WING_METADATA[slot.wing];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusNote(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.85);
      setImageDataUrl(compressed);
      const updated: FrameSlot = {
        ...slot,
        title,
        date,
        story,
        imageDataUrl: compressed,
        updatedAt: new Date().toISOString()
      };
      onSaveSlot(updated);
      setStatusNote('Photo compressed for WebGL and hung in frame.');
    } catch {
      setStatusNote('Could not read that image file. Please try JPEG/PNG/WebP.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = () => {
    setImageDataUrl(null);
    onSaveSlot({
      ...slot,
      title,
      date,
      story,
      imageDataUrl: null,
      updatedAt: new Date().toISOString()
    });
    setStatusNote('Restored to neutral archival mat slot.');
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSlot({
      ...slot,
      title: title.trim() || slot.slotLabel,
      date: date.trim(),
      story: story.trim(),
      imageDataUrl,
      updatedAt: new Date().toISOString()
    });
    setStatusNote('Exhibit details saved.');
  };

  return (
    <div className="exhibit-overlay" role="dialog" aria-modal="false" aria-label={`Exhibit ${slot.slotLabel}`}>
      <div className="glass-panel-gold exhibit-panel">
        <div className="exhibit-header">
          <div>
            <div className="exhibit-wing-tag">
              <span
                className="location-dot"
                style={{ backgroundColor: wingInfo.accentHex, color: wingInfo.accentHex }}
              />
              {wingInfo.shortLabel} Wing • {slot.slotLabel}
            </div>
            <h3 className="exhibit-title" style={{ marginTop: '4px' }}>
              {slot.title}
            </h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close exhibit panel"
            style={{ padding: '6px' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="exhibit-preview-box">
          {imageDataUrl ? (
            <img src={imageDataUrl} alt={title || slot.slotLabel} />
          ) : (
            <div className="empty-mat-preview">
              <strong style={{ fontSize: '0.94rem' }}>
                {slot.slotLabel} • Ready for Memory
              </strong>
              <span style={{ fontSize: '0.78rem', color: '#8b7d6b' }}>
                {curatorMode
                  ? 'Upload a memory photo below to fill this frame.'
                  : 'Switch on Curator Edit Mode in the top bar to upload a photo.'}
              </span>
            </div>
          )}
        </div>

        {!curatorMode ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {slot.date && <div className="exhibit-date">{slot.date}</div>}
            <p className="exhibit-story">
              {slot.story.trim()
                ? slot.story
                : 'No personal caption recorded for this frame yet. Enable Curator Edit Mode to add a photograph, date, and story.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSaveDetails} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="primary-cta"
                style={{ flex: 1, justifyContent: 'center', padding: '9px 12px', fontSize: '0.82rem' }}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <ImagePlus size={15} />
                {uploading
                  ? 'Resizing...'
                  : imageDataUrl
                    ? 'Replace Photo'
                    : 'Upload Photo'}
              </button>
              {imageDataUrl && (
                <button
                  type="button"
                  className="secondary-cta"
                  onClick={handleRemoveImage}
                  title="Remove photo and restore empty linen slot"
                  style={{ padding: '9px 12px' }}
                >
                  <Trash2 size={15} />
                  Remove
                </button>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="exhibit-title-input">
                Memory Title
              </label>
              <input
                id="exhibit-title-input"
                type="text"
                className="text-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Summer by the Lake"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="exhibit-date-input">
                Date / Year
              </label>
              <input
                id="exhibit-date-input"
                type="text"
                className="text-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="e.g., August 14, 2022"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="exhibit-story-input">
                Personal Story / Caption
              </label>
              <textarea
                id="exhibit-story-input"
                rows={3}
                className="text-area"
                value={story}
                onChange={(e) => setStory(e.target.value)}
                placeholder="Write the memory behind this frame..."
              />
            </div>

            {statusNote && (
              <div style={{ fontSize: '0.78rem', color: '#a7e8be' }}>{statusNote}</div>
            )}

            <button
              type="submit"
              className="demo-btn"
              style={{ padding: '9px 14px' }}
            >
              <Save size={15} />
              Save Memory Details
            </button>
          </form>
        )}

        <div className="exhibit-footer">
          <button
            type="button"
            className="secondary-cta"
            onClick={() => onNavigateSlot(-1)}
            style={{ padding: '7px 12px' }}
          >
            <ChevronLeft size={15} />
            Prev Frame
          </button>
          <span style={{ fontSize: '0.74rem', color: '#9e9788', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Pencil size={12} />
            {curatorMode ? 'Curator Mode' : 'Visitor Mode'}
          </span>
          <button
            type="button"
            className="secondary-cta"
            onClick={() => onNavigateSlot(1)}
            style={{ padding: '7px 12px' }}
          >
            Next Frame
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

