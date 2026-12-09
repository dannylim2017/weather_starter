import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './icons';
import { MapView } from './MapView';

interface MapFullscreenProps {
  onClose: () => void;
}

export function MapFullscreen({ onClose }: MapFullscreenProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    // Lock page scroll while the overlay is open, then restore whatever was there before.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Map of saved locations"
      // Above the fixed Theme selector (z-[1000]), which would otherwise cover the close button.
      className="fixed inset-0 z-[1100] bg-slate-900"
    >
      <MapView interactive />
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label="Close map"
        title="Close map (Esc)"
        // Above Leaflet's own panes and controls (z-index up to 1000).
        className="absolute right-4 top-4 z-[1100] flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-slate-800/85 text-white shadow-lg backdrop-blur hover:bg-slate-700"
      >
        <CloseIcon className="h-5 w-5" />
      </button>
    </div>,
    document.body,
  );
}
