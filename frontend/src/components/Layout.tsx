import { Sidebar } from './Sidebar';
import { Hero } from './Hero';
import { ThemeSelector } from './ThemeSelector';

export function Layout() {
  // From sm up: sidebar beside the weather, each scrolling on its own. Below sm (phones and very
  // narrow windows) the fixed 22rem sidebar left the weather under 240px wide, so the sidebar
  // goes on top at full width and the whole page scrolls.
  return (
    <div className="flex min-h-screen w-full flex-col sm:h-full sm:flex-row">
      <Sidebar />
      <Hero />
      <ThemeSelector />
    </div>
  );
}
