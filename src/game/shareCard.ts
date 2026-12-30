export function buildShareText(score: number, distance: number, nightMode: boolean): string {
  const modeLabel = nightMode ? 'Mode Malam' : 'Mode Siang';
  return `Saya meraih skor ${score.toLocaleString('id-ID')} (${distance.toLocaleString('id-ID')} m · ${modeLabel}) di game Santri Al-Mukaromah! Yuk coba kalahkan rekor saya.`;
}

export function getShareUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
}

export function openSocialShare(
  platform: 'whatsapp' | 'x' | 'facebook',
  score: number,
  distance: number,
  nightMode: boolean,
): void {
  const text = buildShareText(score, distance, nightMode);
  const url = getShareUrl();
  let target = '';

  if (platform === 'whatsapp') {
    target = `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
  } else if (platform === 'x') {
    target = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  } else {
    target = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`;
  }

  const a = document.createElement('a');
  a.href = target;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Generates an elegant downloadable PNG score card on client canvas for Instagram/Story sharing.
 */
export function downloadScoreCard(options: {
  displayName: string;
  score: number;
  distance: number;
  coins: number;
  nightMode: boolean;
}): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Serene gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, 1080);
  if (options.nightMode) {
    grad.addColorStop(0, '#0a1925');
    grad.addColorStop(0.55, '#12303c');
    grad.addColorStop(1, '#0a1925');
  } else {
    grad.addColorStop(0, '#eaf4f4');
    grad.addColorStop(0.55, '#f6f1e6');
    grad.addColorStop(1, '#dfe8e2');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1080);

  const ink = options.nightMode ? '#f8fafc' : '#132a2e';
  const muted = options.nightMode ? 'rgba(226,232,240,0.68)' : 'rgba(19,42,46,0.65)';
  const gold = options.nightMode ? '#e6c687' : '#a47e3b';
  const accent = options.nightMode ? '#34d399' : '#0f766e';

  // Hairline geometric border
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 64, 952, 952);
  ctx.strokeStyle = options.nightMode ? 'rgba(230,198,135,0.28)' : 'rgba(164,126,59,0.28)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(86, 86, 908, 908);

  // Subtle crescent emblem
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(540, 220, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = options.nightMode ? '#0d2230' : '#f0f1ea';
  ctx.beginPath();
  ctx.arc(556, 208, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = muted;
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('HASIL LARI PESANTREN', 540, 325);

  ctx.fillStyle = ink;
  ctx.font = '700 68px "Outfit", system-ui, sans-serif';
  ctx.fillText('Santri Al-Mukaromah', 540, 412);

  ctx.fillStyle = accent;
  ctx.font = '600 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(options.displayName, 540, 480);

  // Score
  ctx.fillStyle = muted;
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SKOR', 540, 585);
  ctx.fillStyle = ink;
  ctx.font = '700 132px "JetBrains Mono", monospace';
  ctx.fillText(options.score.toLocaleString('id-ID'), 540, 710);

  // Divider
  ctx.strokeStyle = options.nightMode ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 775);
  ctx.lineTo(860, 775);
  ctx.stroke();

  // Metrics row
  const metrics = [
    { label: 'JARAK', value: `${options.distance.toLocaleString('id-ID')} m` },
    { label: 'KOIN', value: `${options.coins.toLocaleString('id-ID')}` },
    { label: 'SUASANA', value: options.nightMode ? 'Malam' : 'Siang' },
  ];
  metrics.forEach((m, i) => {
    const cx = 270 + i * 270;
    ctx.fillStyle = muted;
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(m.label, cx, 840);
    ctx.fillStyle = ink;
    ctx.font = '600 40px "JetBrains Mono", monospace';
    ctx.fillText(m.value, cx, 895);
  });

  ctx.fillStyle = gold;
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Satu sentuhan · Lari santai penuh semangat', 540, 968);

  const link = document.createElement('a');
  link.download = `santri-al-mukaromah-${options.score}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
