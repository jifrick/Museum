import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Sparkles, X } from 'lucide-react';
import { museumAuth } from '../core/auth';

interface PasscodeModalProps {
  isOpen: boolean;
  onUnlocked: () => void;
  onDismiss: () => void;
}

export const PasscodeModal: React.FC<PasscodeModalProps> = ({
  isOpen,
  onUnlocked,
  onDismiss
}) => {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!isOpen) return null;

  const triggerShake = (message: string) => {
    setErrorMsg(message);
    setShaking(false);
    window.requestAnimationFrame(() => setShaking(true));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setErrorMsg(null);
    const result = await museumAuth.verifyPasscode(passcode);
    setChecking(false);

    if (result.ok) {
      setPasscode('');
      onUnlocked();
    } else {
      triggerShake(result.reason ?? 'Invalid passcode.');
    }
  };

  const handleDemoUnlock = () => {
    setErrorMsg(null);
    museumAuth.demoUnlock();
    onUnlocked();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Museum Entrance Passcode Gate">
      <div className={`glass-panel-gold passcode-card ${shaking ? 'shake' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="passcode-eyebrow">Private Archive Threshold</span>
          <button
            type="button"
            className="icon-btn"
            onClick={onDismiss}
            aria-label="Step back from entrance"
            style={{ padding: '5px' }}
          >
            <X size={15} />
          </button>
        </div>

        <h2 className="passcode-title">The Museum of My Memories</h2>
        <p className="passcode-desc">
          Enter your personal museum passcode to unlatch the grand glass-and-brass
          doors, or use Prototype Demo Unlock for immediate entry.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="input-wrap">
            <input
              type={showPasscode ? 'text' : 'password'}
              className="text-input"
              style={{ paddingRight: '42px' }}
              placeholder="Enter private passcode..."
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              autoFocus
              aria-label="Museum passcode"
            />
            <button
              type="button"
              className="eye-toggle"
              onClick={() => setShowPasscode((prev) => !prev)}
              aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
            >
              {showPasscode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {errorMsg && (
            <div className="error-box" role="alert">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="primary-cta"
            disabled={checking}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <Lock size={16} />
            {checking ? 'Verifying...' : 'Unlock Museum Doors'}
          </button>
        </form>

        <div className="divider-line">or preview prototype</div>

        <button
          type="button"
          className="demo-btn"
          onClick={handleDemoUnlock}
        >
          <Sparkles size={16} />
          Prototype Demo Unlock
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.73rem',
            color: '#9e9788'
          }}
        >
          <KeyRound size={13} />
          <span>
            Ready for Firebase/Supabase/JWT via <code>window.MuseumAuth.setProvider()</code>
          </span>
        </div>
      </div>
    </div>
  );
};

