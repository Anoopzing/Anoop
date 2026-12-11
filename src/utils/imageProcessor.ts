import { CARD_THEMES, PHOTO_FILTERS, ProfileData } from '../types/profile';

/**
 * Reads an uploaded image file and downscales it to max 720px on the longest edge
 * so it remains sharp on retina screens while staying compact for localStorage.
 */
export function processImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WEBP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = () => reject(new Error('Failed to decode the image.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load for export.'));
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawArchPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const topRadius = w / 2;
  const bottomRadius = 18;
  ctx.beginPath();
  ctx.moveTo(x, y + topRadius);
  ctx.arc(x + topRadius, y + topRadius, topRadius, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h - bottomRadius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - bottomRadius, y + h);
  ctx.lineTo(x + bottomRadius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bottomRadius);
  ctx.closePath();
}

function drawAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  profile: ProfileData,
  x: number,
  y: number,
  size: number,
  themeSurface: string,
  accentColor: string
) {
  ctx.save();

  if (profile.avatarShape === 'circle') {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
  } else if (profile.avatarShape === 'arch') {
    drawArchPath(ctx, x, y, size, size * 1.08);
  } else {
    drawRoundedRectPath(ctx, x, y, size, size, size * 0.22);
  }

  ctx.clip();

  if (img) {
    const filterCss = PHOTO_FILTERS[profile.photoFilter].css;
    ctx.filter = filterCss === 'none' ? 'none' : filterCss;

    const targetHeight = profile.avatarShape === 'arch' ? size * 1.08 : size;
    const imgRatio = img.width / img.height;
    const boxRatio = size / targetHeight;

    let drawW: number;
    let drawH: number;
    if (imgRatio > boxRatio) {
      drawH = targetHeight * profile.photoZoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = size * profile.photoZoom;
      drawH = drawW / imgRatio;
    }

    const offsetX = (profile.photoOffsetX / 100) * (size * 0.45);
    const offsetY = (profile.photoOffsetY / 100) * (targetHeight * 0.45);
    const dx = x + (size - drawW) / 2 + offsetX;
    const dy = y + (targetHeight - drawH) / 2 + offsetY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = themeSurface;
    ctx.fillRect(x, y, size, size * 1.1);
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(size * 0.34)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(profile.fullName), x + size / 2, y + size / 2);
  }

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export async function exportProfileCardToPng(profile: ProfileData): Promise<void> {
  const theme = CARD_THEMES[profile.cardTheme];
  const displayFont =
    profile.fontStyle === 'editorial'
      ? '"Playfair Display", Georgia, serif'
      : '"Plus Jakarta Sans", sans-serif';
  const bodyFont = '"DM Sans", sans-serif';

  let loadedImg: HTMLImageElement | null = null;
  if (profile.photoUrl) {
    try {
      loadedImg = await loadImageElement(profile.photoUrl);
    } catch {
      loadedImg = null;
    }
  }

  const canvas = document.createElement('canvas');
  const isPortrait = profile.cardLayout === 'portrait';
  const width = isPortrait ? 920 : 1200;
  const height = isPortrait ? 1060 : 680;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create export canvas.');

  // Outer card background
  ctx.fillStyle = theme.bg;
  drawRoundedRectPath(ctx, 0, 0, width, height, 36);
  ctx.fill();

  // Subtle hairline frame
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, 1.5, 1.5, width - 3, height - 3, 36);
  ctx.stroke();

  const displayName = profile.fullName.trim() || 'Your Name';
  const handle = profile.handle.trim();
  const headline = profile.headline.trim();
  const bio = profile.bio.trim();
  const metaParts = [profile.location.trim(), profile.website.trim(), profile.email.trim()].filter(
    Boolean
  );

  if (profile.cardLayout === 'portrait') {
    const avatarSize = 260;
    const avatarX = (width - avatarSize) / 2;
    const avatarY = 96;
    drawAvatarOnCanvas(
      ctx,
      loadedImg,
      profile,
      avatarX,
      avatarY,
      avatarSize,
      theme.surface,
      profile.accentColor
    );

    let cursorY = avatarY + (profile.avatarShape === 'arch' ? avatarSize * 1.08 : avatarSize) + 58;

    if (handle) {
      ctx.fillStyle = profile.accentColor;
      ctx.font = `600 24px ${bodyFont}`;
      ctx.textAlign = 'center';
      ctx.fillText(handle, width / 2, cursorY);
      cursorY += 54;
    }

    ctx.fillStyle = theme.text;
    ctx.font = `700 58px ${displayFont}`;
    ctx.textAlign = 'center';
    const nameLines = wrapLines(ctx, displayName, width - 140, 2);
    for (const line of nameLines) {
      ctx.fillText(line, width / 2, cursorY);
      cursorY += 66;
    }

    if (headline) {
      ctx.fillStyle = theme.muted;
      ctx.font = `500 28px ${bodyFont}`;
      const headlineLines = wrapLines(ctx, headline, width - 160, 2);
      for (const line of headlineLines) {
        ctx.fillText(line, width / 2, cursorY);
        cursorY += 38;
      }
      cursorY += 16;
    }

    if (bio) {
      ctx.fillStyle = theme.text;
      ctx.globalAlpha = 0.85;
      ctx.font = `400 26px ${bodyFont}`;
      const bioLines = wrapLines(ctx, bio, width - 180, 3);
      for (const line of bioLines) {
        ctx.fillText(line, width / 2, cursorY);
        cursorY += 38;
      }
      ctx.globalAlpha = 1;
    }

    if (metaParts.length > 0) {
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(100, height - 125);
      ctx.lineTo(width - 100, height - 125);
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.font = `500 22px ${bodyFont}`;
      ctx.fillText(metaParts.join('  ·  '), width / 2, height - 66);
    }
  } else if (profile.cardLayout === 'editorial') {
    const avatarSize = 330;
    const avatarX = width - avatarSize - 88;
    const avatarY = (height - (profile.avatarShape === 'arch' ? avatarSize * 1.08 : avatarSize)) / 2;
    drawAvatarOnCanvas(
      ctx,
      loadedImg,
      profile,
      avatarX,
      avatarY,
      avatarSize,
      theme.surface,
      profile.accentColor
    );

    const leftX = 88;
    const maxTextW = width - avatarSize - 230;
    let cursorY = 135;

    if (handle) {
      ctx.fillStyle = profile.accentColor;
      ctx.font = `600 24px ${bodyFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(handle, leftX, cursorY);
      cursorY += 62;
    }

    ctx.fillStyle = theme.text;
    ctx.font = `700 62px ${displayFont}`;
    ctx.textAlign = 'left';
    const nameLines = wrapLines(ctx, displayName, maxTextW, 2);
    for (const line of nameLines) {
      ctx.fillText(line, leftX, cursorY);
      cursorY += 72;
    }

    if (headline) {
      ctx.fillStyle = theme.muted;
      ctx.font = `500 28px ${bodyFont}`;
      const headlineLines = wrapLines(ctx, headline, maxTextW, 2);
      for (const line of headlineLines) {
        ctx.fillText(line, leftX, cursorY);
        cursorY += 38;
      }
      cursorY += 20;
    }

    if (bio) {
      ctx.fillStyle = theme.text;
      ctx.globalAlpha = 0.85;
      ctx.font = `400 25px ${bodyFont}`;
      const bioLines = wrapLines(ctx, bio, maxTextW, 3);
      for (const line of bioLines) {
        ctx.fillText(line, leftX, cursorY);
        cursorY += 37;
      }
      ctx.globalAlpha = 1;
    }

    if (metaParts.length > 0) {
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftX, height - 115);
      ctx.lineTo(avatarX - 48, height - 115);
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.font = `500 21px ${bodyFont}`;
      ctx.fillText(metaParts.join('  ·  '), leftX, height - 62);
    }
  } else {
    // Minimal horizontal badge
    const avatarSize = 210;
    const avatarX = 88;
    const avatarY = 110;
    drawAvatarOnCanvas(
      ctx,
      loadedImg,
      profile,
      avatarX,
      avatarY,
      avatarSize,
      theme.surface,
      profile.accentColor
    );

    const textX = avatarX + avatarSize + 64;
    const maxTextW = width - textX - 88;
    let cursorY = 175;

    ctx.fillStyle = theme.text;
    ctx.font = `700 58px ${displayFont}`;
    ctx.textAlign = 'left';
    const nameLines = wrapLines(ctx, displayName, maxTextW, 2);
    for (const line of nameLines) {
      ctx.fillText(line, textX, cursorY);
      cursorY += 66;
    }

    if (handle || headline) {
      ctx.fillStyle = profile.accentColor;
      ctx.font = `600 25px ${bodyFont}`;
      const sub = [handle, headline].filter(Boolean).join('  ·  ');
      const subLines = wrapLines(ctx, sub, maxTextW, 2);
      for (const line of subLines) {
        ctx.fillText(line, textX, cursorY);
        cursorY += 36;
      }
    }

    if (bio) {
      let bioY = Math.max(cursorY + 34, 390);
      ctx.fillStyle = theme.text;
      ctx.globalAlpha = 0.85;
      ctx.font = `400 26px ${bodyFont}`;
      const bioLines = wrapLines(ctx, bio, width - 176, 3);
      for (const line of bioLines) {
        ctx.fillText(line, 88, bioY);
        bioY += 38;
      }
      ctx.globalAlpha = 1;
    }

    if (metaParts.length > 0) {
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(88, height - 110);
      ctx.lineTo(width - 88, height - 110);
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.font = `500 22px ${bodyFont}`;
      ctx.fillText(metaParts.join('  ·  '), 88, height - 58);
    }
  }

  const slug = (profile.fullName.trim() || 'profile')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const link = document.createElement('a');
  link.download = `${slug || 'profile'}-card.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
