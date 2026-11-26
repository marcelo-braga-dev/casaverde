import { createTheme, darken, lighten } from '@mui/material/styles';

const defaultBrand = {
    primary: '#4361EE',
    primaryDark: '#3550D4',
    primaryDarker: '#2A3FAE',
    primaryLight: '#E0E7FF',
    primarySoft: '#EEF2FF',

    secondary: '#0D9488',
    secondaryDark: '#0F766E',
    secondaryLight: '#CCFBF1',

    accent: '#38BDF8',
    black: '#050505',
    graphite: '#111827',
    white: '#FFFFFF',

    background: '#F6F8FC',
    surface: '#FFFFFF',
    surfaceSoft: '#F3F6FF',

    textPrimary: '#111827',
    textSecondary: '#64748B',
    textMuted: '#94A3B8',

    border: '#E2E8F0',

    // Semântico (pago, aprovado): não acompanha a cor primária da Identidade Visual.
    success: '#16A34A',
    warning: '#D89614',
    error: '#C62828',
    info: '#0284C7',

    gradientPrimary: 'linear-gradient(135deg, #3D5BE0 0%, #4361EE 50%, #6384F5 100%)',
    gradientDark: 'linear-gradient(180deg, #3550D4 0%, #2A3FAE 100%)',
    gradientSidebar: '#FFFFFF',
    gradientHero: 'radial-gradient(ellipse at top right, rgba(255,255,255,0.22), transparent 45%), radial-gradient(ellipse at bottom left, rgba(56,189,248,0.30), transparent 48%), linear-gradient(135deg, #3F5BE6 0%, #4F72F0 60%, #5B8AF0 100%)',
};

const Palette = (mode = 'light', overrides = {}) => {
    const isDark = mode === 'dark';

    const customPrimary = overrides.primary || null;
    const customSecondary = overrides.secondary || null;

    const brand = {
        ...defaultBrand,
        primary: customPrimary || defaultBrand.primary,
        primaryLight: customPrimary ? lighten(customPrimary, 0.82) : defaultBrand.primaryLight,
        primaryDark: customPrimary ? darken(customPrimary, 0.3) : defaultBrand.primaryDark,
        secondary: customSecondary || defaultBrand.secondary,
        secondaryLight: customSecondary ? lighten(customSecondary, 0.82) : defaultBrand.secondaryLight,
        secondaryDark: customSecondary ? darken(customSecondary, 0.3) : defaultBrand.secondaryDark,
    };

    return createTheme({
        palette: {
            mode,

            primary: {
                main: brand.primary,
                light: brand.primaryLight,
                dark: brand.primaryDark,
                contrastText: brand.white,
            },

            secondary: {
                main: brand.secondary,
                light: brand.secondaryLight,
                dark: brand.secondaryDark,
                contrastText: brand.white,
            },

            success: {
                main: brand.success,
                light: defaultBrand.primaryLight,
                dark: defaultBrand.primaryDark,
                contrastText: brand.white,
            },

            warning: {
                main: brand.warning,
                light: '#FFF4D8',
                dark: '#9A6508',
                contrastText: brand.black,
            },

            error: {
                main: brand.error,
                light: '#FDE2E2',
                dark: '#8E1D1D',
                contrastText: brand.white,
            },

            info: {
                main: brand.info,
                light: brand.secondaryLight,
                dark: brand.primaryDark,
                contrastText: brand.white,
            },

            background: {
                default: isDark ? brand.black : brand.background,
                paper: isDark ? brand.graphite : brand.surface,
                sidebar: brand.black,
                header: isDark
                    ? 'rgba(5, 5, 5, 0.82)'
                    : 'rgba(255, 255, 255, 0.86)',
                elevated: isDark ? brand.graphite : brand.surface,
                soft: isDark ? '#1F2937' : brand.surfaceSoft,
            },

            text: {
                primary: isDark ? brand.white : brand.textPrimary,
                secondary: brand.textSecondary,
                disabled: brand.textMuted,
            },

            divider: 'rgba(17, 24, 39, 0.08)',

            grey: {
                50: '#F8FAFC',
                100: '#F1F5F9',
                200: '#E2E8F0',
                300: '#CBD5E1',
                400: '#94A3B8',
                500: '#64748B',
                600: '#475569',
                700: '#334155',
                800: '#1F2937',
                900: '#111827',
            },

            casaVerde: {
                ...brand,
            },

            common: {
                black: brand.black,
                white: brand.white,
            },
        },
    });
};

export default Palette;
