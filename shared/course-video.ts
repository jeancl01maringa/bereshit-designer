export function youtubeId(value: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
    const parts = url.pathname.split('/');
    let key: string | null = null;
    if (host === 'youtu.be') key = parts[1];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      key = parts[1] === 'watch' ? url.searchParams.get('v')
        : ['embed','shorts','live'].includes(parts[1]) ? parts[2] : null;
    }
    return key && /^[\w-]{11}$/.test(key) ? key : null;
  } catch { return null; }
}

export function duration(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
}
