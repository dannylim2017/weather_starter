import { THEMES, useTheme, type ThemeId } from '../theme';
import { useAdaptiveSky } from '../adaptiveSky';

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  useAdaptiveSky(theme === 'adaptive');
  return (
    // Below sm the whole page scrolls (see Layout.tsx), so the selector scrolls away with it
    // instead of floating over the cards.
    <label className="absolute right-4 top-4 z-[1000] flex items-center sm:fixed gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-xl">
      <span>Theme</span>
      <select
        value={theme}
        onChange={(e) => setTheme(e.target.value as ThemeId)}
        className="cursor-pointer bg-transparent text-white focus:outline-none"
        aria-label="Theme"
      >
        {THEMES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  );
}
