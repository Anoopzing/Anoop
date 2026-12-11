import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Trash2, Upload } from 'lucide-react';
import {
  ACCENT_COLORS,
  AvatarShape,
  CARD_THEMES,
  CardFontStyle,
  CardLayout,
  CardTheme,
  PHOTO_FILTERS,
  PhotoFilter,
  ProfileData,
  STARTER_PORTRAITS,
  UiLanguage,
} from '../types/profile';
import { processImageFile } from '../utils/imageProcessor';

interface ProfileEditorProps {
  profile: ProfileData;
  onChange: (patch: Partial<ProfileData>) => void;
  language: UiLanguage;
  onLanguageChange: (lang: UiLanguage) => void;
}

type EditorTab = 'identity' | 'details' | 'style';

const COPY = {
  en: {
    tabIdentity: 'Photo & Name',
    tabDetails: 'Bio & Links',
    tabStyle: 'Card Style',
    photoLabel: 'Profile Photo',
    photoHint: 'Upload JPG, PNG, or WEBP from your device',
    uploadBtn: 'Upload Photo',
    removeBtn: 'Remove',
    starterLabel: 'Or pick a starter portrait',
    framingLabel: 'Adjust Framing',
    zoomLabel: 'Zoom',
    posXLabel: 'Horizontal',
    posYLabel: 'Vertical',
    toneLabel: 'Photo Tone',
    resetFraming: 'Reset Crop',
    nameLabel: 'Full Name',
    namePlaceholder: 'Enter your full name',
    handleLabel: 'Username / Handle',
    handlePlaceholder: '@your.name',
    headlineLabel: 'Role or Tagline',
    headlinePlaceholder: 'Designer, Creator, Student...',
    bioLabel: 'Short Bio',
    bioPlaceholder: 'Write a brief line about yourself...',
    locationLabel: 'City / Location',
    locationPlaceholder: 'Delhi, India',
    websiteLabel: 'Website or Social Link',
    websitePlaceholder: 'yourwebsite.com',
    emailLabel: 'Contact Email',
    emailPlaceholder: 'you@example.com',
    layoutLabel: 'Card Layout',
    themeLabel: 'Surface Finish',
    shapeLabel: 'Photo Frame',
    fontLabel: 'Name Typography',
    accentLabel: 'Accent Color',
  },
  hinglish: {
    tabIdentity: 'Photo aur Naam',
    tabDetails: 'Bio aur Links',
    tabStyle: 'Card Style',
    photoLabel: 'Apni Profile Photo Lagayein',
    photoHint: 'Gallery ya computer se JPG, PNG photo chunein',
    uploadBtn: 'Photo Chunein',
    removeBtn: 'Hatayein',
    starterLabel: 'Ya sample portrait try karein',
    framingLabel: 'Photo Set Karein',
    zoomLabel: 'Zoom',
    posXLabel: 'Left / Right',
    posYLabel: 'Up / Down',
    toneLabel: 'Photo Filter',
    resetFraming: 'Reset Crop',
    nameLabel: 'Apna Naam Daalein',
    namePlaceholder: 'Apna poora naam likhein...',
    handleLabel: 'Username / Handle',
    handlePlaceholder: '@aapka.naam',
    headlineLabel: 'Kaam ya Tagline',
    headlinePlaceholder: 'Designer, Creator, Student...',
    bioLabel: 'Apne Baare Mein (Bio)',
    bioPlaceholder: 'Apne baare mein ek chhoti line likhein...',
    locationLabel: 'Shehar (City)',
    locationPlaceholder: 'Mumbai, India',
    websiteLabel: 'Website ya Social Link',
    websitePlaceholder: 'instagram.com/aapka_naam',
    emailLabel: 'Email Address',
    emailPlaceholder: 'naam@example.com',
    layoutLabel: 'Card Design',
    themeLabel: 'Background Rang',
    shapeLabel: 'Photo Shape',
    fontLabel: 'Naam Font Style',
    accentLabel: 'Accent Color',
  },
} as const;

export function ProfileEditor({
  profile,
  onChange,
  language,
  onLanguageChange,
}: ProfileEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('identity');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const t = COPY[language];

  async function handleFile(file: File) {
    setUploadError(null);
    try {
      const dataUrl = await processImageFile(file);
      onChange({
        photoUrl: dataUrl,
        photoZoom: 1,
        photoOffsetX: 0,
        photoOffsetY: 0,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload this image.');
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }

  return (
    <section
      aria-label="Profile Editor"
      className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
    >
      {/* Top toolbar with tabs + language toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4">
        <div
          role="tablist"
          aria-label="Editor sections"
          className="flex items-center gap-1 rounded-lg bg-gray-100 p-1"
        >
          {(
            [
              ['identity', t.tabIdentity],
              ['details', t.tabDetails],
              ['style', t.tabStyle],
            ] as const
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              role="tab"
              type="button"
              aria-selected={activeTab === tabId}
              onClick={() => setActiveTab(tabId)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                activeTab === tabId
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          className="flex items-center gap-1 rounded-lg bg-gray-100 p-1"
          aria-label="Interface language"
        >
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              language === 'en'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('hinglish')}
            className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              language === 'hinglish'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Hinglish
          </button>
        </div>
      </div>

      {/* Tab 1: Photo & Name */}
      {activeTab === 'identity' && (
        <div className="mt-6 space-y-6">
          {/* Name Field first-class & clear */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="full-name-input"
                className="block text-sm font-medium text-gray-800 mb-1.5"
              >
                {t.nameLabel}
              </label>
              <input
                id="full-name-input"
                type="text"
                maxLength={60}
                value={profile.fullName}
                onChange={(e) => onChange({ fullName: e.target.value })}
                placeholder={t.namePlaceholder}
                className="w-full min-h-[44px] rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-base font-medium text-gray-900 placeholder:text-gray-400 transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="handle-input"
                  className="block text-xs font-medium text-gray-600 mb-1.5"
                >
                  {t.handleLabel}
                </label>
                <input
                  id="handle-input"
                  type="text"
                  maxLength={40}
                  value={profile.handle}
                  onChange={(e) => onChange({ handle: e.target.value })}
                  placeholder={t.handlePlaceholder}
                  className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="headline-input"
                  className="block text-xs font-medium text-gray-600 mb-1.5"
                >
                  {t.headlineLabel}
                </label>
                <input
                  id="headline-input"
                  type="text"
                  maxLength={70}
                  value={profile.headline}
                  onChange={(e) => onChange({ headline: e.target.value })}
                  placeholder={t.headlinePlaceholder}
                  className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="primary-bio-input" className="text-xs font-medium text-gray-600">
                  {t.bioLabel}
                </label>
                <span className="text-xs text-gray-400 tabular-nums">
                  {profile.bio.length} / 160
                </span>
              </div>
              <textarea
                id="primary-bio-input"
                rows={2}
                maxLength={160}
                value={profile.bio}
                onChange={(e) => onChange({ bio: e.target.value })}
                placeholder={t.bioPlaceholder}
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
          </div>

          <hr className="border-gray-100" />

          {/* Photo Upload Dropzone */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-800">{t.photoLabel}</span>
              {profile.photoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      photoUrl: null,
                      photoZoom: 1,
                      photoOffsetX: 0,
                      photoOffsetY: 0,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.removeBtn}</span>
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                isDragging
                  ? 'border-[#2563EB] bg-[#2563EB]/5'
                  : 'border-gray-300 bg-gray-50/70 hover:bg-gray-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
                aria-label={t.uploadBtn}
              />
              <Upload className="h-5 w-5 text-gray-500 mb-2" aria-hidden="true" />
              <p className="text-xs text-gray-600 mb-3">{t.photoHint}</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-800 shadow-2xs transition-colors hover:bg-gray-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <ImagePlus className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                <span>{t.uploadBtn}</span>
              </button>
              {uploadError && (
                <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                  {uploadError}
                </p>
              )}
            </div>

            {/* Starter portraits quick select */}
            <div className="pt-1">
              <p className="text-xs text-gray-500 mb-2">{t.starterLabel}</p>
              <div className="flex items-center gap-2.5">
                {STARTER_PORTRAITS.map((portrait) => {
                  const selected = profile.photoUrl === portrait.src;
                  return (
                    <button
                      key={portrait.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          photoUrl: portrait.src,
                          photoZoom: 1,
                          photoOffsetX: 0,
                          photoOffsetY: 0,
                        })
                      }
                      aria-label={`Use ${portrait.label} starter portrait`}
                      className={`group relative h-12 w-12 overflow-hidden rounded-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        selected
                          ? 'ring-2 ring-[#2563EB] ring-offset-2'
                          : 'border border-gray-200 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={portrait.src}
                        alt={portrait.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Photo Framing Controls */}
          {profile.photoUrl && (
            <div className="space-y-4 border-t border-gray-100 pt-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-800">{t.framingLabel}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      photoZoom: 1,
                      photoOffsetX: 0,
                      photoOffsetY: 0,
                      photoFilter: 'natural',
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.resetFraming}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="flex items-center justify-between text-xs text-gray-600">
                    <span>{t.zoomLabel}</span>
                    <span className="tabular-nums font-medium">{profile.photoZoom.toFixed(1)}x</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={2.4}
                    step={0.05}
                    value={profile.photoZoom}
                    onChange={(e) => onChange({ photoZoom: parseFloat(e.target.value) })}
                    className="w-full accent-[#2563EB] cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="flex items-center justify-between text-xs text-gray-600">
                    <span>{t.posXLabel}</span>
                    <span className="tabular-nums font-medium">{profile.photoOffsetX}%</span>
                  </span>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={profile.photoOffsetX}
                    onChange={(e) => onChange({ photoOffsetX: parseInt(e.target.value, 10) })}
                    className="w-full accent-[#2563EB] cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="flex items-center justify-between text-xs text-gray-600">
                    <span>{t.posYLabel}</span>
                    <span className="tabular-nums font-medium">{profile.photoOffsetY}%</span>
                  </span>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    step={2}
                    value={profile.photoOffsetY}
                    onChange={(e) => onChange({ photoOffsetY: parseInt(e.target.value, 10) })}
                    className="w-full accent-[#2563EB] cursor-pointer"
                  />
                </label>
              </div>

              <div>
                <span className="block text-xs text-gray-600 mb-2">{t.toneLabel}</span>
                <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-gray-100 p-1">
                  {(Object.keys(PHOTO_FILTERS) as PhotoFilter[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChange({ photoFilter: key })}
                      className={`min-h-[34px] rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        profile.photoFilter === key
                          ? 'bg-white text-gray-900 shadow-xs'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      {PHOTO_FILTERS[key].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Bio & Links */}
      {activeTab === 'details' && (
        <div className="mt-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="bio-input" className="text-sm font-medium text-gray-800">
                {t.bioLabel}
              </label>
              <span className="text-xs text-gray-400 tabular-nums">
                {profile.bio.length} / 160
              </span>
            </div>
            <textarea
              id="bio-input"
              rows={3}
              maxLength={160}
              value={profile.bio}
              onChange={(e) => onChange({ bio: e.target.value })}
              placeholder={t.bioPlaceholder}
              className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          <div>
            <label
              htmlFor="location-input"
              className="block text-sm font-medium text-gray-800 mb-1.5"
            >
              {t.locationLabel}
            </label>
            <input
              id="location-input"
              type="text"
              maxLength={50}
              value={profile.location}
              onChange={(e) => onChange({ location: e.target.value })}
              placeholder={t.locationPlaceholder}
              className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="website-input"
                className="block text-sm font-medium text-gray-800 mb-1.5"
              >
                {t.websiteLabel}
              </label>
              <input
                id="website-input"
                type="text"
                maxLength={60}
                value={profile.website}
                onChange={(e) => onChange({ website: e.target.value })}
                placeholder={t.websitePlaceholder}
                className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <label
                htmlFor="email-input"
                className="block text-sm font-medium text-gray-800 mb-1.5"
              >
                {t.emailLabel}
              </label>
              <input
                id="email-input"
                type="email"
                maxLength={60}
                value={profile.email}
                onChange={(e) => onChange({ email: e.target.value })}
                placeholder={t.emailPlaceholder}
                className="w-full min-h-[42px] rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Card Style */}
      {activeTab === 'style' && (
        <div className="mt-6 space-y-6">
          {/* Card Layout */}
          <div>
            <span className="block text-sm font-medium text-gray-800 mb-2">
              {t.layoutLabel}
            </span>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-gray-100 p-1">
              {(
                [
                  ['portrait', 'Portrait'],
                  ['editorial', 'Editorial Split'],
                  ['minimal', 'Minimal Badge'],
                ] as Array<[CardLayout, string]>
              ).map(([layoutKey, label]) => (
                <button
                  key={layoutKey}
                  type="button"
                  onClick={() => onChange({ cardLayout: layoutKey })}
                  className={`min-h-[38px] rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    profile.cardLayout === layoutKey
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Surface Finish */}
          <div>
            <span className="block text-sm font-medium text-gray-800 mb-2">
              {t.themeLabel}
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(Object.keys(CARD_THEMES) as CardTheme[]).map((themeKey) => {
                const theme = CARD_THEMES[themeKey];
                const selected = profile.cardTheme === themeKey;
                return (
                  <button
                    key={themeKey}
                    type="button"
                    onClick={() => onChange({ cardTheme: themeKey })}
                    className={`flex min-h-[44px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-[#2563EB]/5 text-gray-900'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: theme.bg }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Photo Frame Shape */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-gray-800 mb-2">
                {t.shapeLabel}
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-gray-100 p-1">
                {(
                  [
                    ['circle', 'Circle'],
                    ['squircle', 'Rounded'],
                    ['arch', 'Arch'],
                  ] as Array<[AvatarShape, string]>
                ).map(([shapeKey, label]) => (
                  <button
                    key={shapeKey}
                    type="button"
                    onClick={() => onChange({ avatarShape: shapeKey })}
                    className={`min-h-[36px] rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      profile.avatarShape === shapeKey
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-gray-800 mb-2">
                {t.fontLabel}
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-gray-100 p-1">
                {(
                  [
                    ['modern', 'Clean Sans'],
                    ['editorial', 'Editorial Serif'],
                  ] as Array<[CardFontStyle, string]>
                ).map(([fontKey, label]) => (
                  <button
                    key={fontKey}
                    type="button"
                    onClick={() => onChange({ fontStyle: fontKey })}
                    className={`min-h-[36px] rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      profile.fontStyle === fontKey
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <span className="block text-sm font-medium text-gray-800 mb-2">
              {t.accentLabel}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_COLORS.map((color) => {
                const selected = profile.accentColor === color.hex;
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => onChange({ accentColor: color.hex })}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-gray-900 bg-gray-50 text-gray-900'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: color.hex }}
                      aria-hidden="true"
                    />
                    <span>{color.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
