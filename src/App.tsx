import { useCallback, useEffect, useRef, useState } from 'react';
import { useSceneController } from './animation/useSceneController';
import { AsciiTreeStage } from './components/AsciiTreeStage';
import { EffectControls } from './components/EffectControls';
import { MusicPlayerBar } from './components/MusicPlayerBar';
import {
  SANTA_OVERLAY_CONFIG,
  SantaFlightOverlay,
} from './components/SantaFlightOverlay';
import {
  copyOrShareHolidayUrl,
  loadSharedHolidayData,
  syncUrlWithLetter,
} from './shareState';

export function App() {
  const initialSharedRef = useRef<ReturnType<typeof loadSharedHolidayData> | null>(
    null
  );
  if (!initialSharedRef.current) {
    initialSharedRef.current = loadSharedHolidayData(
      SANTA_OVERLAY_CONFIG.DEFAULT_MESSAGE
    );
  }

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [autoRevolve, setAutoRevolve] = useState(true);
  const [rollScrollSignal, setRollScrollSignal] = useState(0);
  const [recipientName, setRecipientName] = useState<string>(
    initialSharedRef.current.recipientName
  );
  const [scrollMessage, setScrollMessage] = useState<string>(
    initialSharedRef.current.scrollMessage
  );
  const sceneController = useSceneController();
  const { state, setGiftMessage } = sceneController;

  // Hydrate any shared gift notes from URL params once on mount
  const hydratedGiftsRef = useRef(false);
  useEffect(() => {
    if (hydratedGiftsRef.current || !initialSharedRef.current) return;
    hydratedGiftsRef.current = true;
    const custom = initialSharedRef.current.customMessages;
    Object.entries(custom).forEach(([idStr, message]) => {
      setGiftMessage(Number(idStr), message);
    });
  }, [setGiftMessage]);

  // Keep shareable URL synced silently as letter/gifts are personalized
  useEffect(() => {
    syncUrlWithLetter({
      recipientName,
      scrollMessage,
      defaultScrollMessage: SANTA_OVERLAY_CONFIG.DEFAULT_MESSAGE,
      customMessages: state.customMessages,
    });
  }, [recipientName, scrollMessage, state.customMessages]);

  const handleShareHolidayCard = useCallback(() => {
    return copyOrShareHolidayUrl({
      recipientName,
      scrollMessage,
      defaultScrollMessage: SANTA_OVERLAY_CONFIG.DEFAULT_MESSAGE,
      customMessages: state.customMessages,
    });
  }, [recipientName, scrollMessage, state.customMessages]);

  const toggleRevolve = useCallback(() => {
    setAutoRevolve((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="app-layout">
      <main className="stage-column">
        <header className="site-header">
          <h1 className="site-title">A LITTLE CHRISTMAS MAGIC</h1>
        </header>

        <div className="stage-wrapper">
          <div className="tree-frame">
            <AsciiTreeStage
              sceneState={state}
              getGlobalMs={sceneController.getGlobalMs}
              autoRevolve={autoRevolve}
              onOpenGift={sceneController.openGift}
              onCloseGiftNote={sceneController.closeGiftNote}
              onStageTap={() => setRollScrollSignal((prev) => prev + 1)}
            />

            <SantaFlightOverlay
              active={state.santa.active}
              startMs={state.santa.startMs}
              getGlobalMs={sceneController.getGlobalMs}
              reducedMotion={state.reducedMotion}
              recipientName={recipientName}
              scrollMessage={scrollMessage}
              rollScrollSignal={rollScrollSignal}
              onRecipientNameChange={setRecipientName}
              onScrollMessageChange={setScrollMessage}
              onShareLetter={handleShareHolidayCard}
            />
          </div>
        </div>
      </main>

      <button
        type="button"
        className={`gear-toggle-btn ${drawerOpen ? 'is-open' : ''}`}
        aria-label={drawerOpen ? 'Push back controls sidebar' : 'Open controls sidebar'}
        aria-expanded={drawerOpen}
        aria-controls="settings-drawer"
        onClick={() => setDrawerOpen((prev) => !prev)}
      >
        <svg
          className="gear-icon"
          viewBox="0 0 24 24"
          width="19"
          height="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      </button>

      <EffectControls
        isOpen={drawerOpen}
        controller={sceneController}
        autoRevolve={autoRevolve}
        recipientName={recipientName}
        scrollMessage={scrollMessage}
        onClose={() => setDrawerOpen(false)}
        onToggleRevolve={toggleRevolve}
        onRecipientNameChange={setRecipientName}
        onScrollMessageChange={setScrollMessage}
        onShareLetter={handleShareHolidayCard}
      />

      <MusicPlayerBar />
    </div>
  );
}

export default App;
