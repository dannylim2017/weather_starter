import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { useStore } from '../state/store';
import { formatTemperature } from './format';
import { WeatherIcon } from './WeatherIcon';
import type { Location } from '../types';

// Default view: the whole of Singapore.
const SINGAPORE_CENTER: L.LatLngTuple = [1.3521, 103.8198];
const DEFAULT_ZOOM = 11;
const SINGLE_LOCATION_ZOOM = 12;

// Leaflet's default marker images are resolved relative to its CSS, which Vite breaks, so pins
// are drawn with CSS in a divIcon instead.
const pinIcon = (selected: boolean) =>
  L.divIcon({
    className: `map-pin${selected ? ' map-pin--selected' : ''}`,
    html: '<span class="map-pin__dot"></span>',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    tooltipAnchor: [0, -10],
  });

function FitToLocations({ locations }: { locations: Location[] }) {
  const map = useMap();
  // Re-fit only when the set of coordinates changes (add/delete), not on every refresh.
  const signature = locations.map((l) => `${l.id}:${l.latitude},${l.longitude}`).join('|');
  const locationsRef = useRef(locations);
  // Latest-value ref: only read inside the effect and its ResizeObserver, never during render.
  // eslint-disable-next-line react-hooks/refs
  locationsRef.current = locations;

  useEffect(() => {
    let userMoved = false;
    const onUserMove = () => {
      userMoved = true;
    };
    map.on('dragstart', onUserMove);

    const fit = () => {
      const current = locationsRef.current;
      // The container can be measured as 0x0 on first paint (flex/backdrop layout); fitting
      // then would clamp to maxZoom and leave every pin off-screen.
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      if (size.x === 0 || size.y === 0) return;

      if (current.length === 0) {
        map.setView(SINGAPORE_CENTER, DEFAULT_ZOOM, { animate: false });
      } else if (current.length === 1) {
        map.setView([current[0].latitude, current[0].longitude], SINGLE_LOCATION_ZOOM, {
          animate: false,
        });
      } else {
        const bounds = L.latLngBounds(
          current.map((l) => [l.latitude, l.longitude] as L.LatLngTuple)
        );
        // Extra top padding leaves room for the weather labels that sit above each pin.
        map.fitBounds(bounds, {
          paddingTopLeft: [48, 64],
          paddingBottomRight: [48, 32],
          maxZoom: 13,
          animate: false,
        });
      }
    };

    fit();
    // Refit when the container is resized (e.g. layout settling), unless the user has panned.
    const observer = new ResizeObserver(() => {
      if (!userMoved) fit();
    });
    observer.observe(map.getContainer());

    return () => {
      observer.disconnect();
      map.off('dragstart', onUserMove);
    };
  }, [map, signature]);

  return null;
}

interface MapViewProps {
  /** Card mode is non-interactive so the page can still scroll; fullscreen is fully interactive. */
  interactive: boolean;
  className?: string;
}

export function MapView({ interactive, className = '' }: MapViewProps) {
  const { locations, selectedId, select } = useStore();
  const icons = useMemo(() => ({ normal: pinIcon(false), selected: pinIcon(true) }), []);

  return (
    <MapContainer
      center={SINGAPORE_CENTER}
      zoom={DEFAULT_ZOOM}
      className={`h-full w-full ${className}`}
      zoomControl={interactive}
      dragging={interactive}
      scrollWheelZoom={interactive}
      doubleClickZoom={interactive}
      touchZoom={interactive}
      boxZoom={interactive}
      keyboard={interactive}
      attributionControl
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <FitToLocations locations={locations} />
      {locations.map((location) => {
        const isSelected = location.id === selectedId;
        const temperature = location.weather.temperature_c;
        const hasTemperature = typeof temperature === 'number' && Number.isFinite(temperature);
        return (
          <Marker
            key={location.id}
            position={[location.latitude, location.longitude]}
            icon={isSelected ? icons.selected : icons.normal}
            zIndexOffset={isSelected ? 1000 : 0}
            eventHandlers={{ click: () => select(location.id) }}
            title={location.weather.area ?? undefined}
            keyboard={false}
          >
            <Tooltip
              // className is only read when a tooltip is created, so remount when it changes.
              key={isSelected ? 'selected' : 'default'}
              permanent
              direction="top"
              className={`map-label${isSelected ? ' map-label--selected' : ''}`}
            >
              <button
                type="button"
                onClick={() => select(location.id)}
                aria-label={`${location.weather.area ?? 'Location'} ${
                  hasTemperature ? formatTemperature(temperature) : ''
                }`.trim()}
                className="flex items-center gap-1 text-xs font-medium text-white"
              >
                <WeatherIcon forecast={location.weather.condition} className="h-4 w-4" />
                {hasTemperature && (
                  <span className="tabular-nums">{formatTemperature(temperature)}</span>
                )}
              </button>
            </Tooltip>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
