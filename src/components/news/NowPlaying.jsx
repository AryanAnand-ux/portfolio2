import { useEffect, useState } from 'react';

const POLL_MS = 30_000;

const NowPlaying = () => {
  const [track, setTrack] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let controller = null;
    let timer = null;

    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      controller?.abort();
      controller = new AbortController();

      try {
        const response = await fetch('/api/now-playing', {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('Music request failed');
        const data = await response.json();
        if (cancelled) return;
        if (!data?.title) {
          setTrack(null);
          return;
        }
        setTrack({
          isPlaying: data.isPlaying === true,
          title: String(data.title),
          artist: typeof data.artist === 'string' ? data.artist : '',
        });
      } catch {
        if (!cancelled) setTrack(null);
      }
    };

    const startPolling = () => {
      if (timer === null) timer = window.setInterval(load, POLL_MS);
    };

    const stopPolling = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      controller?.abort();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopPolling();
        return;
      }
      load();
      startPolling();
    };

    load();
    startPolling();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (!track) return null;

  return (
    <div className="nw-now-playing" data-playing={track.isPlaying ? 'true' : undefined}>
      <span className="nw-now-playing-label">
        {track.isPlaying ? 'Listening to' : 'Last played'}
      </span>
      <p className="nw-now-playing-track" aria-live="polite">
        {track.title}
        {track.artist ? `, ${track.artist}` : ''}
      </p>
    </div>
  );
};

export default NowPlaying;
