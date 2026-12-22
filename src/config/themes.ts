export type ThemeId =
  | 'swiss'
  | 'minimalism'
  | 'neobrutalism'
  | 'cyberpunk'
  | 'bento'
  | 'retrowin';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  available: boolean;
  metaColor: string;
  preview: {
    canvas: string;
    surface: string;
    border: string;
    ink: string;
    accent: string;
    radius: string;
    fontSampleClass: string;
  };
}

export const THEME_STORAGE_KEY = 'wartelsus_theme';
export const DEFAULT_THEME: ThemeId = 'swiss';

export const THEME_OPTIONS: ThemeDefinition[] = [
  {
    id: 'swiss',
    name: 'Swiss Editorial',
    tagline: 'Tipografi serif tegas, garis grid tipis, aksen merah klasik.',
    available: true,
    metaColor: '#111111',
    preview: {
      canvas: '#FAFAF8',
      surface: '#FFFFFF',
      border: '#111111',
      ink: '#111111',
      accent: '#C92A2A',
      radius: '0px',
      fontSampleClass: 'font-serif',
    },
  },
  {
    id: 'minimalism',
    name: 'Minimalism',
    tagline: 'Lega, tenang, sudut lembut, sans geometris dengan aksen teal.',
    available: true,
    metaColor: '#F8F9FA',
    preview: {
      canvas: '#F8F9FA',
      surface: '#FFFFFF',
      border: '#E2E6EA',
      ink: '#1C2127',
      accent: '#2F6F62',
      radius: '10px',
      fontSampleClass: 'font-sans',
    },
  },
  {
    id: 'neobrutalism',
    name: 'Neo Brutalism',
    tagline: 'Garis hitam tebal, bayangan keras, kuning & biru kobalt tegas.',
    available: true,
    metaColor: '#FDE047',
    preview: {
      canvas: '#FFFBEB',
      surface: '#FFFFFF',
      border: '#111111',
      ink: '#111111',
      accent: '#FDE047',
      radius: '3px',
      fontSampleClass: 'font-sans font-extrabold',
    },
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    tagline: 'Latar gelap obsidian dengan aksen neon sian & magenta tajam.',
    available: true,
    metaColor: '#080C14',
    preview: {
      canvas: '#080C14',
      surface: '#0F1624',
      border: '#00E5FF',
      ink: '#F1F5F9',
      accent: '#FF4D94',
      radius: '3px',
      fontSampleClass: 'font-mono font-bold',
    },
  },
  {
    id: 'bento',
    name: 'Bento Grid',
    tagline: 'Kompartemen modular membulat di atas nampan abu sejuk, aksen indigo.',
    available: true,
    metaColor: '#ECEEF2',
    preview: {
      canvas: '#ECEEF2',
      surface: '#FFFFFF',
      border: '#DFE3EA',
      ink: '#111827',
      accent: '#4F46E5',
      radius: '12px',
      fontSampleClass: 'font-sans font-bold',
    },
  },
  {
    id: 'retrowin',
    name: 'Retro Windows',
    tagline: 'Klasik era 95/98 dengan panel bevel 3D, bilah biru tua & aksen teal.',
    available: true,
    metaColor: '#000080',
    preview: {
      canvas: '#008080',
      surface: '#C0C0C0',
      border: '#404040',
      ink: '#000000',
      accent: '#000080',
      radius: '0px',
      fontSampleClass: 'font-sans font-bold',
    },
  },
];

export function isAvailableTheme(value: string | null | undefined): value is ThemeId {
  return THEME_OPTIONS.some((t) => t.id === value && t.available);
}

export function getInitialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (isAvailableTheme(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return DEFAULT_THEME;
}

export function applyThemeToDocument(themeId: ThemeId): void {
  const safeId: ThemeId = isAvailableTheme(themeId) ? themeId : DEFAULT_THEME;
  document.documentElement.setAttribute('data-theme', safeId);

  const def = THEME_OPTIONS.find((t) => t.id === safeId);
  if (def) {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', def.metaColor);
    }
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, safeId);
  } catch {
    // Ignore storage write failures
  }
}
