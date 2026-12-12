import { useEffect, useRef, useState } from 'react';
import { AudioUiSnapshot, christmasAudio } from '../audio/christmasAudio';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const safe = Math.floor(sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

export function MusicPlayerBar() {
  const [snap, setSnap] = useState<AudioUiSnapshot>(() =>
    christmasAudio.getSnapshot()
  );
  const [collapsed, setCollapsed] = useState(true);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const barRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  }>({
    dragging: false,
    startClientX: 0,
    startClientY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    christmasAudio.installUnlockHook();
    return christmasAudio.subscribe(() => {
      setSnap(christmasAudio.getSnapshot());
    });
  }, []);

  const handleGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    if (!barRef.current) return;

    dragStateRef.current = {
      dragging: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleGripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.dragging) return;
    const rawX = ds.origX + (e.clientX - ds.startClientX);
    const rawY = ds.origY + (e.clientY - ds.startClientY);

    const maxOffsetX = Math.max(120, window.innerWidth - 340);
    const maxOffsetY = Math.max(120, window.innerHeight - 160);
    setDragOffset({
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX * 0.35, rawX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY * 0.35, rawY)),
    });
  };

  const handleGripPointerUp = () => {
    dragStateRef.current.dragging = false;
  };

  const progressPct =
    snap.durationSec > 0
      ? Math.min(100, (snap.currentTimeSec / snap.durationSec) * 100)
      : 0;

  const trackTitle = snap.track ? snap.track.title : 'Drop songs into src/assets';
  const trackCount = snap.tracks.length;

  return (
    <div
      ref={barRef}
      className={`music-bar ${collapsed ? 'is-collapsed' : ''} ${snap.isPlaying && !snap.musicMuted ? 'is-playing' : ''}`}
      style={
        dragOffset.x !== 0 || dragOffset.y !== 0
          ? {
              transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
            }
          : undefined
      }
      role="region"
      aria-label="Christmas media controller"
    >
      <div
        className="music-bar-header"
        onPointerDown={handleGripPointerDown}
        onPointerMove={handleGripPointerMove}
        onPointerUp={handleGripPointerUp}
        onPointerCancel={handleGripPointerUp}
        title="Drag to move media controller"
      >
        <div className="music-track-meta">
          <span
            className="music-beat-dot"
            style={{
              transform: `scale(${1 + snap.beatLevel * 0.75})`,
              opacity:
                snap.isPlaying && !snap.musicMuted
                  ? 0.5 + snap.beatLevel * 0.5
                  : 0.35,
            }}
            aria-hidden="true"
          />
          <button
            type="button"
            className="music-track-title-btn"
            aria-expanded={playlistOpen}
            onClick={() => {
              if (collapsed) {
                setCollapsed(false);
              } else if (trackCount > 0) {
                setPlaylistOpen((prev) => !prev);
              }
            }}
          >
            {trackCount > 0 && (
              <span className="music-track-index">
                {snap.trackIndex + 1}/{trackCount}
              </span>
            )}
            <span className="music-track-name">{trackTitle}</span>
          </button>
        </div>

        <div className="music-header-actions">
          {snap.needsGestureToUnmute && trackCount > 0 && (
            <button
              type="button"
              className="music-unmute-hint"
              onClick={() => christmasAudio.togglePlay()}
            >
              Tap for music
            </button>
          )}
          {collapsed && trackCount > 0 && (
            <button
              type="button"
              className="music-icon-btn is-active"
              aria-label={snap.isPlaying ? 'Pause music' : 'Play music'}
              onClick={() => christmasAudio.togglePlay()}
            >
              {snap.isPlaying ? '⏸' : '▶'}
            </button>
          )}
          <button
            type="button"
            className="music-icon-btn"
            aria-label={collapsed ? 'Expand media controller' : 'Minimize media controller'}
            onClick={() => {
              setCollapsed((prev) => !prev);
              setPlaylistOpen(false);
            }}
          >
            {collapsed ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <div className="music-progress-row">
            <span className="music-time">{formatTime(snap.currentTimeSec)}</span>
            <input
              type="range"
              className="music-seek-slider"
              aria-label="Music timeline scrub bar"
              min={0}
              max={Math.max(1, snap.durationSec)}
              step={0.1}
              disabled={snap.durationSec <= 0}
              value={snap.currentTimeSec}
              style={
                {
                  '--progress-pct': `${progressPct.toFixed(2)}%`,
                } as React.CSSProperties
              }
              onChange={(e) => christmasAudio.seekTo(Number(e.target.value))}
            />
            <span className="music-time">{formatTime(snap.durationSec)}</span>
          </div>

          <div className="music-controls-row">
            <div className="music-transport-group">
              <button
                type="button"
                className="music-ctrl-btn"
                aria-label="Previous song"
                disabled={trackCount === 0}
                onClick={() => christmasAudio.prevTrack()}
              >
                ⏮
              </button>

              <button
                type="button"
                className={`music-play-btn ${!snap.isPlaying || snap.needsGestureToUnmute ? 'needs-unlock' : ''}`}
                aria-label={snap.isPlaying ? 'Pause music' : 'Play music'}
                disabled={trackCount === 0}
                onClick={() => christmasAudio.togglePlay()}
              >
                {snap.isPlaying ? '⏸' : '▶'}
              </button>

              <button
                type="button"
                className="music-ctrl-btn"
                aria-label="Skip to next song"
                disabled={trackCount === 0}
                onClick={() => christmasAudio.nextTrack()}
              >
                ⏭
              </button>
            </div>

            <div className="music-volume-group" title="Music volume">
              <button
                type="button"
                className={`music-icon-btn ${snap.musicMuted || snap.musicVolume === 0 ? 'is-muted' : 'is-active'}`}
                aria-label={snap.musicMuted ? 'Unmute song' : 'Mute song'}
                onClick={() => christmasAudio.toggleMusicMute()}
              >
                {snap.musicMuted || snap.musicVolume === 0 ? '🔇' : '🔊'}
              </button>
              <input
                type="range"
                className="music-volume-slider"
                aria-label="Music volume"
                min={0}
                max={1}
                step={0.02}
                value={snap.musicMuted ? 0 : snap.musicVolume}
                onChange={(e) =>
                  christmasAudio.setMusicVolume(Number(e.target.value))
                }
              />
            </div>
          </div>

          {playlistOpen && trackCount > 0 && (
            <div className="music-playlist" role="listbox" aria-label="Song list">
              {snap.tracks.map((song, idx) => (
                <button
                  key={song.id}
                  type="button"
                  role="option"
                  aria-selected={idx === snap.trackIndex}
                  className={`music-playlist-item ${idx === snap.trackIndex ? 'is-active' : ''}`}
                  onClick={() => {
                    christmasAudio.selectTrack(idx);
                    setPlaylistOpen(false);
                  }}
                >
                  <span className="music-playlist-num">{idx + 1}.</span>
                  <span className="music-playlist-title">{song.title}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
