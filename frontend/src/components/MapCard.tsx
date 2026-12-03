import { useCallback, useRef, useState } from 'react';
import { ExpandIcon, LocationIcon } from './icons';
import { MapFullscreen } from './MapFullscreen';
import { MapView } from './MapView';

export function MapCard() {
  const [isExpanded, setIsExpanded] = useState(false);
  const expandRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setIsExpanded(false);
    // Return focus to the control that opened the overlay.
    requestAnimationFrame(() => expandRef.current?.focus());
  }, []);

  return (
    <section className="overflow-hidden rounded-2xl border border-white/15 bg-white/[0.08] backdrop-blur-xl">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
        <span className="flex items-center gap-2">
          <LocationIcon className="h-3.5 w-3.5" />
          <span>Map</span>
        </span>
        <button
          ref={expandRef}
          type="button"
          onClick={() => setIsExpanded(true)}
          aria-label="Expand map to fullscreen"
          title="Expand map"
          className="flex h-6 w-6 items-center justify-center rounded-full text-white/70 hover:bg-white/15 hover:text-white"
        >
          <ExpandIcon />
        </button>
      </header>
      {/* `isolate` keeps Leaflet's internal z-indexes from escaping above page overlays. */}
      <div className="isolate h-72">
        {!isExpanded && <MapView interactive={false} />}
      </div>
      {isExpanded && <MapFullscreen onClose={close} />}
    </section>
  );
}
