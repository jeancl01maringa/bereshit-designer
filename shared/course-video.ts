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

// Prefer the YouTube cover selected by the creator. Smaller videos may only have HQ.
export function loadYoutubePoster(image: HTMLImageElement, video: string) {
  const sizes = ['maxresdefault','hqdefault'];
  image.alt = '';
  image.referrerPolicy = 'no-referrer';
  image.hidden = true;
  function next() {
    const size = sizes.shift();
    if (!size) {image.hidden=true;return}
    image.src = 'https://i.ytimg.com/vi/'+video+'/'+size+'.jpg';
  }
  image.onerror = next;
  image.onload = () => {
    if (image.naturalWidth<320) next();
    else image.hidden=false;
  };
  next();
}
