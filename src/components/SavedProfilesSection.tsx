import { Plus, Trash2 } from 'lucide-react';
import { CARD_THEMES, ProfileData, TEMPLATE_PRESETS, UiLanguage } from '../types/profile';
import { AvatarFrame } from './AvatarFrame';

interface SavedProfilesSectionProps {
  savedProfiles: ProfileData[];
  activeProfileId: string;
  onSelectProfile: (profile: ProfileData) => void;
  onDeleteProfile: (id: string) => void;
  onCreateNew: () => void;
  onApplyTemplate: (patch: Partial<ProfileData>) => void;
  language: UiLanguage;
}

export function SavedProfilesSection({
  savedProfiles,
  activeProfileId,
  onSelectProfile,
  onDeleteProfile,
  onCreateNew,
  onApplyTemplate,
  language,
}: SavedProfilesSectionProps) {
  return (
    <div className="space-y-14">
      {/* Quick Templates */}
      <section id="templates" aria-labelledby="templates-heading" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="templates-heading"
              className="font-display text-2xl font-bold tracking-tight text-gray-900"
            >
              {language === 'hinglish' ? 'Quick Card Templates' : 'Card Templates'}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {language === 'hinglish'
                ? 'Ek click mein card ka look aur layout badlein.'
                : 'Switch card layout, finish, and typography in one click while keeping your photo and name.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {TEMPLATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyTemplate(preset.patch)}
              className="group rounded-2xl border border-gray-200 bg-white p-5 text-left transition-colors hover:border-[#2563EB] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-gray-900 group-hover:text-[#2563EB] transition-colors">
                  {preset.title}
                </h3>
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10"
                  style={{ backgroundColor: preset.patch.accentColor }}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-xs text-gray-500">{preset.subtitle}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Saved Profiles */}
      <section id="saved-profiles" aria-labelledby="saved-profiles-heading" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="saved-profiles-heading"
              className="font-display text-2xl font-bold tracking-tight text-gray-900"
            >
              {language === 'hinglish' ? 'Aapki Saved Profiles' : 'Saved Profiles'}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {language === 'hinglish'
                ? 'Aapke browser mein safe rakhi hui profiles.'
                : 'Profiles stored locally in your browser so you can edit or switch anytime.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Plus className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
            <span>{language === 'hinglish' ? 'Nayi Profile Banayein' : 'New Profile'}</span>
          </button>
        </div>

        {savedProfiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
            <p className="text-sm font-medium text-gray-700">
              {language === 'hinglish'
                ? 'Abhi koi profile save nahi hai. Upar apna naam aur photo lagakar Save Profile dabaiye.'
                : 'No saved profiles yet. Add your photo and name above, then click Save Profile.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {savedProfiles.map((item) => {
              const theme = CARD_THEMES[item.cardTheme];
              const isSelected = item.id === activeProfileId;
              const formattedDate = new Intl.DateTimeFormat('en-US', {
                month: 'short',
                day: 'numeric',
              }).format(new Date(item.updatedAt));

              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-colors ${
                    isSelected ? 'border-[#2563EB]' : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile(item)}
                    className="flex items-start gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
                  >
                    <AvatarFrame
                      photoUrl={item.photoUrl}
                      fullName={item.fullName || 'User'}
                      shape={item.avatarShape}
                      zoom={item.photoZoom}
                      offsetX={item.photoOffsetX}
                      offsetY={item.photoOffsetY}
                      filter={item.photoFilter}
                      surfaceBg={theme.surface}
                      accentColor={item.accentColor}
                      borderColor={theme.border}
                      sizeClassName="h-16 w-16"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-semibold text-gray-900 truncate">
                        {item.fullName.trim() || 'Untitled Profile'}
                      </h3>
                      <p className="mt-0.5 text-xs text-gray-600 truncate">
                        {item.headline.trim() || item.handle.trim() || 'Personal Profile'}
                      </p>
                      <p className="mt-2 text-xs text-gray-400">
                        <span>{theme.label}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">Updated {formattedDate}</span>
                      </p>
                    </div>
                  </button>

                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onSelectProfile(item)}
                      className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                    >
                      {isSelected ? 'Editing Now' : 'Load into Studio'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(item.id)}
                      aria-label={`Delete ${item.fullName || 'profile'}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
