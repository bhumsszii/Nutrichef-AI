/** NutriChef design tokens. Colours are named after the Indian kitchen they come from. */
export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  primary: string; // coriander
  onPrimary: string;
  primarySoft: string;
  danger: string;
  dangerSoft: string;
  // macro identity colours (used by rings, charts, chips)
  calories: string; // chilli
  protein: string; // beetroot
  carbs: string; // turmeric
  fat: string; // jamun
  fibre: string; // curry leaf
}

export const lightColors: ThemeColors = {
  bg: '#F4F8F5',
  surface: '#FFFFFF',
  surfaceAlt: '#E8F0EB',
  border: '#D8E3DC',
  text: '#13211A',
  muted: '#5B6E63',
  primary: '#1E7B57',
  onPrimary: '#FFFFFF',
  primarySoft: '#DDF0E6',
  danger: '#B3261E',
  dangerSoft: '#FBE4E2',
  calories: '#E2552B',
  protein: '#C0356A',
  carbs: '#D79A10',
  fat: '#6552CC',
  fibre: '#2E9B6F',
};

export const darkColors: ThemeColors = {
  bg: '#0C130F',
  surface: '#141E18',
  surfaceAlt: '#1D2A23',
  border: '#27372E',
  text: '#E9F2EC',
  muted: '#92A99B',
  primary: '#3FC38C',
  onPrimary: '#06241A',
  primarySoft: '#173A2B',
  danger: '#FF8A80',
  dangerSoft: '#3B1D1B',
  calories: '#FF7A50',
  protein: '#F0689A',
  carbs: '#F2B63A',
  fat: '#9A8AF2',
  fibre: '#4CD3A0',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
// Different radii for different jobs: small controls, content cards, hero surfaces.
export const radius = { sm: 10, md: 14, lg: 22, xl: 30, pill: 999 } as const;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const typeScale = {
  display: { fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
  title: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  heading: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
} as const;

export type TypeVariant = keyof typeof typeScale;
