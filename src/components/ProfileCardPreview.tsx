import { CARD_THEMES, ProfileData } from '../types/profile';
import { AvatarFrame } from './AvatarFrame';

interface ProfileCardPreviewProps {
  profile: ProfileData;
}

export function ProfileCardPreview({ profile }: ProfileCardPreviewProps) {
  const theme = CARD_THEMES[profile.cardTheme];
  const displayName = profile.fullName.trim() || 'Your Name';
  const handle = profile.handle.trim();
  const headline = profile.headline.trim();
  const bio = profile.bio.trim();

  const metaItems = [
    profile.location.trim(),
    profile.website.trim(),
    profile.email.trim(),
  ].filter(Boolean);

  const nameFontClass =
    profile.fontStyle === 'editorial'
      ? 'font-serif-editorial tracking-tight'
      : 'font-display tracking-tight';

  const archHeightAdjust = profile.avatarShape === 'arch' ? 'h-36 w-32' : 'h-32 w-32';
  const editorialArchAdjust = profile.avatarShape === 'arch' ? 'h-48 w-44' : 'h-44 w-44';
  const minimalArchAdjust = profile.avatarShape === 'arch' ? 'h-28 w-24' : 'h-24 w-24';

  return (
    <div className="studio-grid-bg flex min-h-[420px] items-center justify-center rounded-2xl border border-gray-200 p-6 sm:p-10">
      {profile.cardLayout === 'portrait' && (
        <article
          aria-label="Live profile card preview"
          className="w-full max-w-[440px] rounded-2xl p-8 text-center transition-colors duration-200"
          style={{
            backgroundColor: theme.bg,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
        >
          <div className="flex justify-center">
            <AvatarFrame
              photoUrl={profile.photoUrl}
              fullName={displayName}
              shape={profile.avatarShape}
              zoom={profile.photoZoom}
              offsetX={profile.photoOffsetX}
              offsetY={profile.photoOffsetY}
              filter={profile.photoFilter}
              surfaceBg={theme.surface}
              accentColor={profile.accentColor}
              borderColor={theme.border}
              sizeClassName={archHeightAdjust}
            />
          </div>

          <div className="mt-6 space-y-2">
            {handle && (
              <p
                className="text-sm font-semibold tracking-normal"
                style={{ color: profile.accentColor }}
              >
                {handle}
              </p>
            )}

            <h2
              className={`${nameFontClass} text-3xl font-bold leading-tight break-words`}
              style={{ textWrap: 'balance' }}
            >
              {displayName}
            </h2>

            {headline && (
              <p className="text-sm font-medium" style={{ color: theme.muted }}>
                {headline}
              </p>
            )}
          </div>

          {bio && (
            <p
              className="mt-5 text-sm leading-relaxed break-words opacity-90"
              style={{ color: theme.text }}
            >
              {bio}
            </p>
          )}

          {metaItems.length > 0 && (
            <div
              className="mt-6 border-t pt-4 text-xs font-medium"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                {metaItems.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-2">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="truncate max-w-[200px]">{item}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </article>
      )}

      {profile.cardLayout === 'editorial' && (
        <article
          aria-label="Live profile card preview"
          className="w-full max-w-[580px] rounded-2xl p-8 transition-colors duration-200"
          style={{
            backgroundColor: theme.bg,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
        >
          <div className="flex flex-col-reverse gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-2.5">
              {handle && (
                <p
                  className="text-xs font-semibold tracking-normal"
                  style={{ color: profile.accentColor }}
                >
                  {handle}
                </p>
              )}

              <h2
                className={`${nameFontClass} text-3xl font-bold leading-tight break-words`}
                style={{ textWrap: 'balance' }}
              >
                {displayName}
              </h2>

              {headline && (
                <p className="text-sm font-medium" style={{ color: theme.muted }}>
                  {headline}
                </p>
              )}

              {bio && (
                <p
                  className="pt-2 text-sm leading-relaxed break-words opacity-90"
                  style={{ color: theme.text }}
                >
                  {bio}
                </p>
              )}
            </div>

            <div className="flex justify-start sm:justify-end">
              <AvatarFrame
                photoUrl={profile.photoUrl}
                fullName={displayName}
                shape={profile.avatarShape}
                zoom={profile.photoZoom}
                offsetX={profile.photoOffsetX}
                offsetY={profile.photoOffsetY}
                filter={profile.photoFilter}
                surfaceBg={theme.surface}
                accentColor={profile.accentColor}
                borderColor={theme.border}
                sizeClassName={editorialArchAdjust}
              />
            </div>
          </div>

          {metaItems.length > 0 && (
            <div
              className="mt-7 border-t pt-4 text-xs font-medium"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {metaItems.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-2">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="truncate max-w-[220px]">{item}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </article>
      )}

      {profile.cardLayout === 'minimal' && (
        <article
          aria-label="Live profile card preview"
          className="w-full max-w-[540px] rounded-2xl p-8 transition-colors duration-200"
          style={{
            backgroundColor: theme.bg,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
        >
          <div className="flex items-center gap-5">
            <AvatarFrame
              photoUrl={profile.photoUrl}
              fullName={displayName}
              shape={profile.avatarShape}
              zoom={profile.photoZoom}
              offsetX={profile.photoOffsetX}
              offsetY={profile.photoOffsetY}
              filter={profile.photoFilter}
              surfaceBg={theme.surface}
              accentColor={profile.accentColor}
              borderColor={theme.border}
              sizeClassName={minimalArchAdjust}
            />

            <div className="min-w-0 flex-1">
              <h2
                className={`${nameFontClass} text-2xl font-bold leading-tight break-words`}
                style={{ textWrap: 'balance' }}
              >
                {displayName}
              </h2>
              {(handle || headline) && (
                <p
                  className="mt-1 text-sm font-medium truncate"
                  style={{ color: profile.accentColor }}
                >
                  {[handle, headline].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>

          {bio && (
            <p
              className="mt-5 text-sm leading-relaxed break-words opacity-90"
              style={{ color: theme.text }}
            >
              {bio}
            </p>
          )}

          {metaItems.length > 0 && (
            <div
              className="mt-6 border-t pt-4 text-xs font-medium"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {metaItems.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-2">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span className="truncate max-w-[210px]">{item}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </article>
      )}
    </div>
  );
}
