import type { ThemePresetId } from '../types/domain';

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  description: string;
  fontDisplay: string;
  fontBody: string;
  light: {
    canvas: string;
    surface: string;
    subtle: string;
    textPrimary: string;
    textSecondary: string;
    accent: string;
    accentContrast: string;
    border: string;
  };
  dark: {
    canvas: string;
    surface: string;
    subtle: string;
    textPrimary: string;
    textSecondary: string;
    accent: string;
    accentContrast: string;
    border: string;
  };
}

export const THEME_PRESETS: Record<ThemePresetId, ThemePresetDefinition> = {
  'luxo-contemporaneo': {
    id: 'luxo-contemporaneo',
    name: 'Luxo Contemporâneo',
    description: 'Calcário quente, obsídio profundo e bronze arquitetônico.',
    fontDisplay: '"Cormorant Garamond", Georgia, serif',
    fontBody: '"DM Sans", system-ui, sans-serif',
    light: {
      canvas: '#f8f7f4',
      surface: '#ffffff',
      subtle: '#efede7',
      textPrimary: '#141619',
      textSecondary: '#52565e',
      accent: '#8f6f42',
      accentContrast: '#ffffff',
      border: 'rgba(20, 22, 25, 0.09)',
    },
    dark: {
      canvas: '#0b0d10',
      surface: '#12151a',
      subtle: '#181c23',
      textPrimary: '#f4f2ed',
      textSecondary: '#a1a7b3',
      accent: '#c7a36b',
      accentContrast: '#0b0d10',
      border: 'rgba(255, 255, 255, 0.09)',
    },
  },
  'minimalista-premium': {
    id: 'minimalista-premium',
    name: 'Minimalista Premium',
    description: 'Branco galeria, tipografia geométrica limpa e grafite puro.',
    fontDisplay: '"Plus Jakarta Sans", system-ui, sans-serif',
    fontBody: '"Plus Jakarta Sans", system-ui, sans-serif',
    light: {
      canvas: '#fafafa',
      surface: '#ffffff',
      subtle: '#f1f1f2',
      textPrimary: '#111214',
      textSecondary: '#5a5d64',
      accent: '#18181b',
      accentContrast: '#ffffff',
      border: 'rgba(17, 18, 20, 0.08)',
    },
    dark: {
      canvas: '#09090b',
      surface: '#111114',
      subtle: '#18181d',
      textPrimary: '#f4f4f5',
      textSecondary: '#a1a1aa',
      accent: '#e4e4e7',
      accentContrast: '#09090b',
      border: 'rgba(255, 255, 255, 0.08)',
    },
  },
  'imobiliario-moderno': {
    id: 'imobiliario-moderno',
    name: 'Imobiliário Moderno',
    description: 'Ardósia contemporânea com azul cobalto institucional.',
    fontDisplay: '"Plus Jakarta Sans", system-ui, sans-serif',
    fontBody: '"DM Sans", system-ui, sans-serif',
    light: {
      canvas: '#f5f7fa',
      surface: '#ffffff',
      subtle: '#eaeff5',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
      accent: '#1e3a8a',
      accentContrast: '#ffffff',
      border: 'rgba(15, 23, 42, 0.09)',
    },
    dark: {
      canvas: '#080e1a',
      surface: '#0f172a',
      subtle: '#172238',
      textPrimary: '#f1f5f9',
      textSecondary: '#94a3b8',
      accent: '#60a5fa',
      accentContrast: '#080e1a',
      border: 'rgba(255, 255, 255, 0.09)',
    },
  },
  'elegancia-classica': {
    id: 'elegancia-classica',
    name: 'Elegância Clássica',
    description: 'Marfim editorial com verde-floresta profundo e serifas clássicas.',
    fontDisplay: '"Playfair Display", Georgia, serif',
    fontBody: '"DM Sans", system-ui, sans-serif',
    light: {
      canvas: '#f7f5f0',
      surface: '#ffffff',
      subtle: '#ede9e0',
      textPrimary: '#1a1f1c',
      textSecondary: '#4c544f',
      accent: '#1f4d3a',
      accentContrast: '#ffffff',
      border: 'rgba(26, 31, 28, 0.1)',
    },
    dark: {
      canvas: '#0c110e',
      surface: '#131b16',
      subtle: '#1a241e',
      textPrimary: '#f1efe9',
      textSecondary: '#9aa69e',
      accent: '#6db392',
      accentContrast: '#0c110e',
      border: 'rgba(255, 255, 255, 0.1)',
    },
  },
  'arquitetura-editorial': {
    id: 'arquitetura-editorial',
    name: 'Arquitetura Editorial',
    description: 'Contraste brutalista refinado, concreto claro e bronze escuro.',
    fontDisplay: '"Cormorant Garamond", Georgia, serif',
    fontBody: '"Plus Jakarta Sans", system-ui, sans-serif',
    light: {
      canvas: '#f2f2ef',
      surface: '#fafaf8',
      subtle: '#e6e5e0',
      textPrimary: '#171717',
      textSecondary: '#525252',
      accent: '#715b3e',
      accentContrast: '#ffffff',
      border: 'rgba(23, 23, 23, 0.11)',
    },
    dark: {
      canvas: '#101010',
      surface: '#171717',
      subtle: '#212121',
      textPrimary: '#f5f5f4',
      textSecondary: '#a3a3a3',
      accent: '#d4b283',
      accentContrast: '#101010',
      border: 'rgba(255, 255, 255, 0.1)',
    },
  },
};

export function applyThemeToDocument(
  presetId: ThemePresetId,
  isDark: boolean,
  customAccent?: string
) {
  const preset = THEME_PRESETS[presetId] || THEME_PRESETS['luxo-contemporaneo'];
  const palette = isDark ? preset.dark : preset.light;
  const root = document.documentElement;

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--bg-canvas', palette.canvas);
  root.style.setProperty('--bg-surface', palette.surface);
  root.style.setProperty('--bg-subtle', palette.subtle);
  root.style.setProperty('--text-primary', palette.textPrimary);
  root.style.setProperty('--text-secondary', palette.textSecondary);
  root.style.setProperty('--border-hairline', palette.border);
  root.style.setProperty('--accent-color', customAccent && customAccent.trim() ? customAccent : palette.accent);
  root.style.setProperty('--accent-contrast', palette.accentContrast);
  root.style.setProperty('--font-display', preset.fontDisplay);
  root.style.setProperty('--font-body', preset.fontBody);
}
