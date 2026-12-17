// Server-side Last.fm proxy. The API key stays in Vercel environment variables;
// nothing here is bundled into the client.
import process from 'node:process';

const CACHE_CONTROL = 's-maxage=30, stale-while-revalidate=60';
const GENERIC_ERROR = { error: 'Music data is unavailable.' };

export default async function handler(request, response) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', CACHE_CONTROL);

  const user = process.env.LASTFM_USER;
  const apiKey = process.env.LASTFM_API_KEY;
  if (!user || !apiKey) {
    response.status(500).json(GENERIC_ERROR);
    return;
  }

  const endpoint = `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${encodeURIComponent(user)}&api_key=${encodeURIComponent(apiKey)}&format=json&limit=1`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const upstream = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!upstream.ok) throw new Error('Last.fm request failed');

    const data = await upstream.json();
    const recent = data?.recenttracks?.track;
    const track = Array.isArray(recent) ? recent[0] : recent;
    const title = typeof track?.name === 'string' ? track.name.trim() : '';
    if (!title) {
      response.status(200).json({ title: null });
      return;
    }

    const artist = typeof track.artist?.['#text'] === 'string' ? track.artist['#text'].trim() : '';
    response.status(200).json({
      isPlaying: track['@attr']?.nowplaying === 'true',
      title,
      artist,
    });
  } catch {
    // Never leak the upstream URL, key or error details to the client.
    response.status(500).json(GENERIC_ERROR);
  } finally {
    clearTimeout(timeout);
  }
}
