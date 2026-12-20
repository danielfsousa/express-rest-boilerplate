export type ResolvedThemeMode = 'light' | 'dark';

export interface ResolvedDesignTokens {
  colors: {
    canvas: string;
    surface: string;
    mutedSurface: string;
    mutedBorder: string;
    ink: string;
    inkSecondary: string;
    inkMuted: string;
    accent: string;
    onAccent: string;
    border: string;
    borderStrong: string;
    info: string;
    infoBg: string;
    infoBorder: string;
    infoText: string;
    success: string;
    successBg: string;
    successBorder: string;
    successText: string;
    warning: string;
    warningBg: string;
    warningBorder: string;
    warningText: string;
    error: string;
    errorBg: string;
    errorBorder: string;
    errorText: string;
  };
  typography: {
    headingFamily: string;
    bodyFamily: string;
    codeFamily: string;
    heading1Size: string;
    heading2Size: string;
    bodySize: string;
    supportingSize: string;
  };
  radii: {
    inner: string;
    element: string;
    container: string;
    full: string;
  };
  borders: {
    width: string;
  };
}

const SHARED_TYPOGRAPHY = {
  headingFamily:
    'Montserrat, Figtree, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  bodyFamily:
    'Figtree, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  codeFamily: '"JetBrains Mono", "SF Mono", Monaco, Consolas, monospace',
  heading1Size: '1.5rem',
  heading2Size: '1.25rem',
  bodySize: '0.875rem',
  supportingSize: '0.75rem',
} as const;

const SHARED_RADII = {
  inner: '4px',
  element: '8px',
  container: '12px',
  full: '9999px',
} as const;

const SHARED_BORDERS = {
  width: '1px',
} as const;

export const starterLightTokens: ResolvedDesignTokens = {
  colors: {
    canvas: '#FAFAFA',
    surface: '#FFFFFF',
    mutedSurface: '#F3F3F2',
    mutedBorder: '#E5E5E3',
    ink: '#171717',
    inkSecondary: '#4D4D4D',
    inkMuted: '#7D7D7D',
    accent: '#171717',
    onAccent: '#FFFFFF',
    border: '#EBEBEB',
    borderStrong: '#C9C9C9',
    info: '#1D4ED8',
    infoBg: '#EFF6FF',
    infoBorder: '#BFDBFE',
    infoText: '#1E40AF',
    success: '#297A3A',
    successBg: '#EAF5EC',
    successBorder: '#B7E1BF',
    successText: '#1F5E2C',
    warning: '#B45309',
    warningBg: '#FEF6E7',
    warningBorder: '#F7D794',
    warningText: '#92400E',
    error: '#C81E1E',
    errorBg: '#FEECEC',
    errorBorder: '#F8B4B4',
    errorText: '#9B1C1C',
  },
  typography: { ...SHARED_TYPOGRAPHY },
  radii: { ...SHARED_RADII },
  borders: { ...SHARED_BORDERS },
};

export const starterDarkTokens: ResolvedDesignTokens = {
  colors: {
    canvas: '#111110',
    surface: '#191918',
    mutedSurface: '#262624',
    mutedBorder: '#333330',
    ink: '#F5F5F4',
    inkSecondary: '#B5B5B0',
    inkMuted: '#787873',
    accent: '#F5F5F4',
    onAccent: '#171717',
    border: '#2E2E2B',
    borderStrong: '#454540',
    info: '#60A5FA',
    infoBg: '#172554',
    infoBorder: '#1E3A8A',
    infoText: '#93C5FD',
    success: '#4ADE80',
    successBg: '#14331C',
    successBorder: '#1E522B',
    successText: '#86EFAC',
    warning: '#FBBF24',
    warningBg: '#33250B',
    warningBorder: '#5C4312',
    warningText: '#FDE68A',
    error: '#F87171',
    errorBg: '#361414',
    errorBorder: '#632323',
    errorText: '#FCA5A5',
  },
  typography: { ...SHARED_TYPOGRAPHY },
  radii: { ...SHARED_RADII },
  borders: { ...SHARED_BORDERS },
};

/**
 * Resolve concrete Starter Stone design tokens for non-CSS targets
 * such as transactional email templates.
 */
export function resolveStarterTokens(mode: ResolvedThemeMode = 'light'): ResolvedDesignTokens {
  return mode === 'dark' ? starterDarkTokens : starterLightTokens;
}
