import { useState } from 'react';
import { GIFT_CONFIG, GIFT_SPECS } from '../animation/giftBox';
import { SceneController } from '../animation/useSceneController';
import { SANTA_OVERLAY_CONFIG } from './SantaFlightOverlay';

interface EffectControlsProps {
  isOpen: boolean;
  controller: SceneController;
  autoRevolve: boolean;
  recipientName: string;
  scrollMessage: string;
  onClose: () => void;
  onToggleRevolve: () => void;
  onRecipientNameChange: (next: string) => void;
  onScrollMessageChange: (next: string) => void;
  onShareLetter: () => Promise<'copied'>;
}

export function EffectControls({
  isOpen,
  controller,
  autoRevolve,
  recipientName,
  scrollMessage,
  onClose,
  onToggleRevolve,
  onRecipientNameChange,
  onScrollMessageChange,
  onShareLetter,
}: EffectControlsProps) {
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied'>('idle');
  const {
    state,
    reducedMotionOverride,
    setReducedMotionOverride,
    toggleRibbon,
    toggleSnowfall,
    toggleFireworks,
    toggleGifts,
    toggleTwinkle,
    toggleShootingStar,
    toggleSanta,
    startSequence,
    openGift,
    setGiftMessage,
    resetAll,
  } = controller;

  const editGiftId = state.gifts.selectedGiftId ?? 0;
  const editGiftSpec =
    GIFT_SPECS.find((g) => g.id === editGiftId) ?? GIFT_SPECS[0];
  const currentGiftValue =
    state.customMessages[editGiftId] ?? editGiftSpec.defaultMessage;

  return (
    <aside
      id="settings-drawer"
      className={`sidebar-drawer ${isOpen ? 'is-open' : ''}`}
      aria-label="Controls sidebar"
      aria-hidden={!isOpen}
    >
      <div className="drawer-header">
        <h2 className="drawer-title">Scene Controls</h2>
        <button
          type="button"
          className="drawer-close-btn"
          aria-label="Push back sidebar"
          tabIndex={isOpen ? 0 : -1}
          onClick={onClose}
        >
          <span aria-hidden="true">→</span>
        </button>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-grid" role="group" aria-label="Show playback">
          <button
            type="button"
            className="action-btn action-btn--primary"
            tabIndex={isOpen ? 0 : -1}
            onClick={() => {
              startSequence();
              onClose();
            }}
          >
            Replay Show
          </button>

          <button
            type="button"
            className="action-btn"
            tabIndex={isOpen ? 0 : -1}
            onClick={resetAll}
          >
            Quiet Tree
          </button>
        </div>
      </div>

      <div className="sidebar-section">
        <h3 className="sidebar-heading">Effects</h3>
        <div className="toggle-list" role="group" aria-label="Scene effects">
          <button
            type="button"
            className={`toggle-row ${autoRevolve && !state.reducedMotion ? 'is-active' : ''}`}
            aria-pressed={autoRevolve && !state.reducedMotion}
            disabled={state.reducedMotion}
            tabIndex={isOpen ? 0 : -1}
            onClick={onToggleRevolve}
          >
            <span>Tree Rotation</span>
            <span className="toggle-pill">
              {autoRevolve && !state.reducedMotion ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.snowfall.active ? 'is-active' : ''}`}
            aria-pressed={state.snowfall.active}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleSnowfall}
          >
            <span>Snowfall</span>
            <span className="toggle-pill">
              {state.snowfall.active ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.ribbonEnabled ? 'is-active' : ''}`}
            aria-pressed={state.ribbonEnabled}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleRibbon}
          >
            <span>Lights Ribbon</span>
            <span className="toggle-pill">
              {state.ribbonEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.twinkle.active ? 'is-active' : ''}`}
            aria-pressed={state.twinkle.active}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleTwinkle}
          >
            <span>Twinkle Lights</span>
            <span className="toggle-pill">
              {state.twinkle.active ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.fireworks.active ? 'is-active' : ''}`}
            aria-pressed={state.fireworks.active}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleFireworks}
          >
            <span>Sky Fireworks</span>
            <span className="toggle-pill">
              {state.fireworks.active ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.shootingStar.active ? 'is-active' : ''}`}
            aria-pressed={state.shootingStar.active}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleShootingStar}
          >
            <span>Shooting Star</span>
            <span className="toggle-pill">
              {state.shootingStar.active ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.gifts.active ? 'is-active' : ''}`}
            aria-pressed={state.gifts.active}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleGifts}
          >
            <span>Gifts</span>
            <span className="toggle-pill">
              {state.gifts.active ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.santa.active ? 'is-active' : ''}`}
            aria-pressed={state.santa.active}
            tabIndex={isOpen ? 0 : -1}
            onClick={toggleSanta}
          >
            <span>Santa &amp; Scroll</span>
            <span className="toggle-pill">
              {state.santa.active ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            className={`toggle-row ${state.reducedMotion ? 'is-active' : ''}`}
            aria-pressed={state.reducedMotion}
            tabIndex={isOpen ? 0 : -1}
            onClick={() => {
              if (reducedMotionOverride === null) {
                setReducedMotionOverride(!state.reducedMotion);
              } else {
                setReducedMotionOverride(null);
              }
            }}
          >
            <span>Reduced Motion</span>
            <span className="toggle-pill">
              {state.reducedMotion ? 'On' : 'Off'}
            </span>
          </button>
        </div>
      </div>

      <div className="sidebar-section">
        <h3 className="sidebar-heading">Scroll Letter</h3>
        <div className="gift-note-editor">
          <label htmlFor="santa-recipient-input" className="gift-note-label">
            To / Recipient&apos;s name
          </label>
          <input
            id="santa-recipient-input"
            type="text"
            className="gift-note-input"
            maxLength={60}
            tabIndex={isOpen ? 0 : -1}
            value={recipientName}
            placeholder="e.g. Sarah, Mom, Alex..."
            onChange={(e) => onRecipientNameChange(e.target.value)}
          />
        </div>

        <div className="gift-note-editor">
          <label htmlFor="santa-scroll-note-input" className="gift-note-label">
            Scroll message
          </label>
          <textarea
            id="santa-scroll-note-input"
            rows={4}
            className="gift-note-input gift-note-textarea"
            maxLength={1200}
            tabIndex={isOpen ? 0 : -1}
            value={scrollMessage}
            placeholder={SANTA_OVERLAY_CONFIG.DEFAULT_MESSAGE}
            onChange={(e) => onScrollMessageChange(e.target.value)}
          />
          <button
            type="button"
            className="action-btn action-btn--primary"
            tabIndex={isOpen ? 0 : -1}
            onClick={async () => {
              const res = await onShareLetter();
              setShareStatus(res);
              window.setTimeout(() => setShareStatus('idle'), 2200);
            }}
          >
            {shareStatus === 'copied'
              ? 'Shareable Link Copied ✓'
              : 'Copy Shareable Link'}
          </button>
        </div>

        {state.gifts.active && (
          <div className="gift-note-editor">
            <div className="gift-selector-bar" role="group" aria-label="Select gift">
              {GIFT_SPECS.map((g) => {
                const isSelected = state.gifts.selectedGiftId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={`gift-chip ${isSelected ? 'is-selected' : ''}`}
                    tabIndex={isOpen ? 0 : -1}
                    onClick={() => openGift(g.id)}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
            <label htmlFor="gift-note-input" className="gift-note-label">
              {editGiftSpec.label} note
            </label>
            <input
              id="gift-note-input"
              type="text"
              className="gift-note-input"
              maxLength={90}
              tabIndex={isOpen ? 0 : -1}
              value={currentGiftValue}
              placeholder={GIFT_CONFIG.DEFAULT_MESSAGE}
              onChange={(e) => setGiftMessage(editGiftId, e.target.value)}
            />
          </div>
        )}
      </div>

      <p className="sidebar-hint">
        Drag tree to rotate · Tap sky for fireworks · Drop songs into{' '}
        <code>src/assets/</code>.
      </p>
    </aside>
  );
}
