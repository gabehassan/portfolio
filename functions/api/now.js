// Lanyard's hostname fails to resolve in Chrome with Google secure DNS, so the page asks this instead
const LANYARD = 'https://api.lanyard.rest/v1/users/130451476001587201';
const LETTERBOXD = 'https://letterboxd.com/pop01/rss/';

function line(p) {
  if (!p) return '';
  const s = p.spotify;
  if (s) return '. Listening to ' + s.artist.replace(/; /g, ', ') + ', ' + s.song;
  for (const a of p.activities || []) {
    if (a.type === 2) return '. Listening to ' + (a.state ? a.state + ', ' : '') + (a.details || a.name);
    if (a.type === 0) return '. Playing ' + a.name;
    if (a.type === 3) return '. Watching ' + (a.details || a.name);
  }
  return '';
}

// Spotify covers phones and anything else Discord can't see. It needs three secrets set on the Pages project.
let token = '', expires = 0;

async function spotify(env) {
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET || !env.SPOTIFY_REFRESH_TOKEN) return '';
  if (Date.now() > expires) {
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(env.SPOTIFY_CLIENT_ID + ':' + env.SPOTIFY_CLIENT_SECRET),
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(env.SPOTIFY_REFRESH_TOKEN)
    });
    const d = await r.json();
    if (!d.access_token) return '';
    token = d.access_token;
    expires = Date.now() + (d.expires_in - 60) * 1000;
  }
  const r = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { headers: { Authorization: 'Bearer ' + token } });
  const now = r.status === 200 ? await r.json() : null;
  if (!now || !now.is_playing || !now.item || !now.item.artists) return '';
  return '. Listening to ' + now.item.artists.map((a) => a.name).join(', ') + ', ' + now.item.name;
}

// The most recently pushed repo. With a token it counts private repos too, but never returns their names.
async function pushed(env) {
  const headers = { 'User-Agent': 'gabehassan.com', Accept: 'application/vnd.github+json' };
  let url = 'https://api.github.com/users/gabehassan/repos?sort=pushed&per_page=1';
  if (env.GITHUB_TOKEN) {
    url = 'https://api.github.com/user/repos?sort=pushed&per_page=1&affiliation=owner';
    headers.Authorization = 'Bearer ' + env.GITHUB_TOKEN;
  }
  const r = await fetch(url, { headers, cf: { cacheTtl: 300, cacheEverything: true } });
  const repo = r.ok ? (await r.json())[0] : null;
  if (!repo || !repo.pushed_at) return null;
  return { repo: repo.private ? '' : repo.name, at: repo.pushed_at };
}

function decode(s) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(x?)([0-9a-f]+);/gi, (m, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

// The newest diary entry in the feed. Lists and other items have no watched date and are skipped.
function film(xml) {
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const tag = (name) => {
      const t = m[1].match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>'));
      return t ? decode(t[1]).trim() : '';
    };
    const title = tag('letterboxd:filmTitle'), url = tag('link');
    if (!title || !tag('letterboxd:watchedDate') || !url.startsWith('https://letterboxd.com/')) continue;
    const r = parseFloat(tag('letterboxd:memberRating')) || 0;
    return { title, url, stars: '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '') };
  }
  return null;
}

export async function onRequestGet({ env }) {
  const [music, discord, watched, push] = await Promise.all([
    spotify(env || {}).catch(() => ''),
    fetch(LANYARD, { cf: { cacheTtl: 10, cacheEverything: true } })
      .then((r) => r.json()).then((d) => line(d.data)).catch(() => ''),
    fetch(LETTERBOXD, { headers: { 'User-Agent': 'gabehassan.com' }, cf: { cacheTtl: 600, cacheEverything: true } })
      .then((r) => (r.ok ? r.text() : '')).then(film).catch(() => null),
    pushed(env || {}).catch(() => null)
  ]);
  // Playing right now on Spotify, then whatever Discord shows
  const text = music || discord;
  return new Response(JSON.stringify({ line: text, from: music ? 'spotify' : discord ? 'discord' : '', film: watched, push }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=10', 'X-Robots-Tag': 'noindex' }
  });
}
