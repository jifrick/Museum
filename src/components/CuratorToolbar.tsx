import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { FrameSlot } from '../types/museum';

interface CuratorToolbarProps {
  visible: boolean;
  slots: Record<string, FrameSlot>;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetAll: () => void;
}

export const CuratorToolbar: React.FC<CuratorToolbarProps> = ({
  visible,
  slots,
  onExportJson,
  onImportJson,
  onResetAll
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!visible) return null;

  const all = Object.values(slots);
  const filledCount = all.filter((s) => s.imageDataUrl !== null).length;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
    e.target.value = '';
  };

  return (
    <div className="glass-panel-gold curator-bar" role="region" aria-label="Curator Configuration Tools">
      <span className="curator-badge">
        Curator • {filledCount}/{all.length} Filled
      </span>

      <button type="button" className="icon-btn" onClick={onExportJson}>
        <Download size={14} />
        Export JSON
      </button>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFile}
        style={{ display: 'none' }}
      />
      <button
        type="button"
        className="icon-btn"
        onClick={() => fileRef.current?.click()}
      >
        <Upload size={14} />
        Import JSON
      </button>

      {!confirmReset ? (
        <button
          type="button"
          className="icon-btn"
          onClick={() => setConfirmReset(true)}
        >
          <RotateCcw size={14} />
          Reset
        </button>
      ) : (
        <button
          type="button"
          className="icon-btn"
          style={{ borderColor: '#ff7b7b', color: '#ffc2c2' }}
          onClick={() => {
            setConfirmReset(false);
            onResetAll();
          }}
          onMouseLeave={() => setConfirmReset(false)}
        >
          Confirm Clear All?
        </button>
      )}
    </div>
  );
};

