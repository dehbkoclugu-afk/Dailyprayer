export type ThemeName = 'vigil' | 'dawn';

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  /** tab bar / bottom chrome — one step darker than surface */
  chrome: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  gold: string;
  /** Brand emphasis independent from legacy component naming. */
  sacredGold: string;
  goldSoft: string;
  onGold: string;
  /** Primary and secondary copy rendered over artwork. */
  onArtwork: string;
  onArtworkMuted: string;
  /** Visible keyboard/assistive focus treatment. */
  focusRing: string;
  blue: string;
  success: string;
  danger: string;
  border: string;
  /** verse-card gradient stops */
  duskFrom: string;
  duskTo: string;
}

export const themes: Record<ThemeName, ThemeColors> = {
  vigil: {
    bg: '#0E1220',
    surface: '#171C2E',
    surfaceAlt: '#1F2740',
    chrome: '#12172A',
    ink: '#F2EEE6',
    inkSoft: '#A9A698',
    inkFaint: '#8F8D84',
    gold: '#D9A441',
    sacredGold: '#E7B85B',
    goldSoft: '#2E2718',
    onGold: '#1A1206',
    onArtwork: '#F7F1E7',
    onArtworkMuted: '#E8E4DC',
    focusRing: '#7C9CD9',
    blue: '#7C9CD9',
    success: '#7FB58A',
    danger: '#D97B6C',
    border: '#262D45',
    duskFrom: '#2B2352',
    duskTo: '#0E1220',
  },
  dawn: {
    bg: '#FBF7F0',
    surface: '#FFFFFF',
    surfaceAlt: '#F3EDE2',
    chrome: '#F6F1E7',
    ink: '#221E19',
    inkSoft: '#6E675C',
    inkFaint: '#756E64',
    gold: '#80540A',
    sacredGold: '#926209',
    goldSoft: '#F5E7C8',
    onGold: '#FFFFFF',
    onArtwork: '#F7F1E7',
    onArtworkMuted: '#E8E4DC',
    focusRing: '#4A6BAA',
    blue: '#4A6BAA',
    success: '#3E7C4F',
    danger: '#B0492F',
    border: '#E7DFD0',
    duskFrom: '#5B4A8A',
    duskTo: '#1E1B33',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  hero: 28,
  card: 24,
  inner: 16,
  pill: 999,
} as const;

export const grainOpacity: Record<ThemeName, number> = {
  vigil: 0.04,
  dawn: 0.015,
};

export const interaction = {
  pressedOpacity: 0.72,
  disabledOpacity: 0.48,
  focusRingWidth: 2,
} as const;

export const elevation = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 2,
  },
  hero: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 5,
  },
  floating: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 8,
  },
} as const;

/**
 * Theme-independent colors for text and chrome painted *on artwork* (hero
 * cards, the player, sheets' scrims). Artwork stays dark in both themes, so
 * these don't switch with Vigil/Dawn — but they live here, not inline.
 */
export const art = {
  ink: '#F2EEE6',
  highlight: '#FFDA88',
  inkSoft: 'rgba(242,238,230,0.88)',
  textShadow: 'rgba(0,0,0,0.78)',
  scrim: 'rgba(6,8,16,0.6)',
  night: '#0E1220',
} as const;

/** Primary-action gold gradient stops. */
export const goldGradient = ['#E2B04A', '#C99534'] as const;

/**
 * Upper bound for Dynamic Type inside fixed-height artwork cards (verse hero,
 * ritual and plan cards). Text still grows with the system setting, but stops
 * before it would clip; full-length reading surfaces scale without a cap.
 */
export const FIXED_CARD_TEXT_SCALE = 1.4;
/** Backwards-compatible alias while existing cards migrate to semantic roles. */
export const shadow = { card: elevation.card } as const;
