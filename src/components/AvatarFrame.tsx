import { useState } from 'react';
import { AvatarShape, PHOTO_FILTERS, PhotoFilter } from '../types/profile';
import { getInitials } from '../utils/imageProcessor';

interface AvatarFrameProps {
  photoUrl: string | null;
  fullName: string;
  shape: AvatarShape;
  zoom: number;
  offsetX: number;
  offsetY: number;
  filter: PhotoFilter;
  surfaceBg: string;
  accentColor: string;
  borderColor: string;
  sizeClassName?: string;
}

export function AvatarFrame({
  photoUrl,
  fullName,
  shape,
  zoom,
  offsetX,
  offsetY,
  filter,
  surfaceBg,
  accentColor,
  borderColor,
  sizeClassName = 'h-32 w-32',
}: AvatarFrameProps) {
  const [imgError, setImgError] = useState(false);

  const shapeRadiusClass =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'arch'
        ? 'rounded-t-full rounded-b-2xl'
        : 'rounded-[22%]';

  const showImage = Boolean(photoUrl) && !imgError;

  return (
    <div
      className={`relative shrink-0 overflow-hidden select-none ${sizeClassName} ${shapeRadiusClass}`}
      style={{
        backgroundColor: surfaceBg,
        boxShadow: `inset 0 0 0 1px ${borderColor}`,
      }}
    >
      {showImage ? (
        <img
          src={photoUrl!}
          alt={fullName ? `${fullName} profile photo` : 'Profile photo'}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          onLoad={() => setImgError(false)}
          className="h-full w-full object-cover transition-transform duration-150"
          style={{
            filter: PHOTO_FILTERS[filter].css,
            transform: `translate(${offsetX * 0.45}%, ${offsetY * 0.45}%) scale(${zoom})`,
          }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span
            className="font-display text-3xl font-bold tracking-tight"
            style={{ color: accentColor }}
          >
            {getInitials(fullName)}
          </span>
        </div>
      )}
    </div>
  );
}
