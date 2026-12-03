import { useEffect, useState } from 'react';

export const THEMES = [
  { id: 'apple', label: 'Apple' },
  { id: 'clear-sky', label: 'Clear Sky' },
  { id: 'midnight-observatory', label: 'Midnight Observatory' },
  { id: 'glassmorphism', label: 'Glassmorphism' },
  { id: 'retro-terminal', label: 'Retro Terminal' },
  { id: 'paper-almanac', label: 'Paper Almanac' },
  { id: 'swiss-minimal', label: 'Swiss Minimal' },
  { id: 'neo-brutalist', label: 'Neo-Brutalist' },
  { id: 'pastel-soft', label: 'Pastel Soft' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'storm-front', label: 'Storm Front' },
  { id: 'solarized-warm', label: 'Solarized Warm' },
  { id: 'tropical-sunset', label: 'Tropical Sunset' },
  { id: 'nordic-frost', label: 'Nordic Frost' },
  { id: 'newspaper-forecast', label: 'Newspaper Forecast' },
  { id: 'cyberpunk-neon', label: 'Cyberpunk Neon' },
  { id: 'cockpit-hud', label: 'Cockpit HUD' },
  { id: 'high-contrast', label: 'High Contrast' },
  { id: 'adaptive', label: 'Adaptive Weather' },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

const STORAGE_KEY = 'weather-theme';
const DEFAULT_THEME: ThemeId = 'apple';

function readStoredTheme(): ThemeId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return THEMES.find((t) => t.id === stored)?.id ?? DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>(readStoredTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* storage unavailable */
    }
  }, [theme]);

  return { theme, setTheme };
}
