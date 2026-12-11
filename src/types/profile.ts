export type AvatarShape = 'circle' | 'squircle' | 'arch';
export type CardTheme = 'ivory' | 'sand' | 'slate' | 'obsidian';
export type CardLayout = 'portrait' | 'editorial' | 'minimal';
export type PhotoFilter = 'natural' | 'warm' | 'mono' | 'crisp';
export type CardFontStyle = 'modern' | 'editorial';
export type UiLanguage = 'en' | 'hinglish';

export interface ProfileData {
  id: string;
  fullName: string;
  handle: string;
  headline: string;
  bio: string;
  location: string;
  website: string;
  email: string;
  photoUrl: string | null;
  photoZoom: number;
  photoOffsetX: number;
  photoOffsetY: number;
  photoFilter: PhotoFilter;
  avatarShape: AvatarShape;
  cardTheme: CardTheme;
  cardLayout: CardLayout;
  accentColor: string;
  fontStyle: CardFontStyle;
  updatedAt: number;
}

export interface StarterPortrait {
  id: string;
  label: string;
  src: string;
}

export const STARTER_PORTRAITS: StarterPortrait[] = [
  {
    id: 'portrait-1',
    label: 'Studio Warm',
    src: '/src/assets/images/starter_portrait_one_1796969720702.jpg',
  },
  {
    id: 'portrait-2',
    label: 'Daylight Minimal',
    src: '/src/assets/images/starter_portrait_two_1796969719248.jpg',
  },
  {
    id: 'portrait-3',
    label: 'Editorial Mono',
    src: '/src/assets/images/starter_portrait_three_1796969721549.jpg',
  },
];

export const ACCENT_COLORS = [
  { id: 'cobalt', label: 'Cobalt', hex: '#2563EB' },
  { id: 'cinnabar', label: 'Cinnabar', hex: '#E11D48' },
  { id: 'forest', label: 'Forest', hex: '#15803D' },
  { id: 'ochre', label: 'Ochre', hex: '#B45309' },
] as const;

export const CARD_THEMES: Record<
  CardTheme,
  {
    label: string;
    bg: string;
    text: string;
    muted: string;
    border: string;
    surface: string;
    isDark: boolean;
  }
> = {
  ivory: {
    label: 'Crisp Ivory',
    bg: '#FFFFFF',
    text: '#111827',
    muted: '#6B7280',
    border: '#E5E7EB',
    surface: '#F3F4F6',
    isDark: false,
  },
  sand: {
    label: 'Warm Paper',
    bg: '#F7F4EE',
    text: '#1C1917',
    muted: '#57534E',
    border: '#E7E0D4',
    surface: '#EDE7DC',
    isDark: false,
  },
  slate: {
    label: 'Cool Slate',
    bg: '#F1F5F9',
    text: '#0F172A',
    muted: '#475569',
    border: '#CBD5E1',
    surface: '#E2E8F0',
    isDark: false,
  },
  obsidian: {
    label: 'Deep Obsidian',
    bg: '#111318',
    text: '#F9FAFB',
    muted: '#9CA3AF',
    border: '#272A33',
    surface: '#1C1F26',
    isDark: true,
  },
};

export const PHOTO_FILTERS: Record<PhotoFilter, { label: string; css: string }> = {
  natural: { label: 'Natural', css: 'none' },
  warm: { label: 'Warm', css: 'sepia(0.16) saturate(1.12) contrast(1.03)' },
  mono: { label: 'B&W', css: 'grayscale(1) contrast(1.08)' },
  crisp: { label: 'Crisp', css: 'contrast(1.1) saturate(1.08) brightness(1.02)' },
};

export const DEFAULT_PROFILE: ProfileData = {
  id: 'default-profile',
  fullName: 'Ananya Sharma',
  handle: '@ananya.sharma',
  headline: 'Product Designer & Visual Storyteller',
  bio: 'Crafting calm, human-centered digital interfaces and editorial brand systems from Mumbai.',
  location: 'Mumbai, India',
  website: 'ananyasharma.design',
  email: 'hello@ananya.design',
  photoUrl: STARTER_PORTRAITS[0].src,
  photoZoom: 1,
  photoOffsetX: 0,
  photoOffsetY: 0,
  photoFilter: 'natural',
  avatarShape: 'squircle',
  cardTheme: 'ivory',
  cardLayout: 'portrait',
  accentColor: '#2563EB',
  fontStyle: 'modern',
  updatedAt: Date.now(),
};

export const TEMPLATE_PRESETS: Array<{
  id: string;
  title: string;
  subtitle: string;
  patch: Partial<ProfileData>;
}> = [
  {
    id: 'creator-editorial',
    title: 'Editorial Spotlight',
    subtitle: 'Split portrait · Warm paper · Serif display',
    patch: {
      cardLayout: 'editorial',
      cardTheme: 'sand',
      avatarShape: 'arch',
      fontStyle: 'editorial',
      accentColor: '#B45309',
      photoFilter: 'warm',
    },
  },
  {
    id: 'studio-clean',
    title: 'Studio Classic',
    subtitle: 'Centered portrait · Crisp ivory · Geometric sans',
    patch: {
      cardLayout: 'portrait',
      cardTheme: 'ivory',
      avatarShape: 'squircle',
      fontStyle: 'modern',
      accentColor: '#2563EB',
      photoFilter: 'natural',
    },
  },
  {
    id: 'obsidian-badge',
    title: 'Obsidian Minimal',
    subtitle: 'Horizontal badge · Deep obsidian · High contrast',
    patch: {
      cardLayout: 'minimal',
      cardTheme: 'obsidian',
      avatarShape: 'circle',
      fontStyle: 'modern',
      accentColor: '#E11D48',
      photoFilter: 'crisp',
    },
  },
];
