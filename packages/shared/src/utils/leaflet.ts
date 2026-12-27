import type { DivIcon } from 'leaflet';

/** What every map of the app has in common. */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const MAX_ZOOM = 19;

/** Required by the license of the map. */
export const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

const MARKER =
  '<svg viewBox="0 0 32 40" class="size-full fill-primary stroke-white" stroke-width="2" aria-hidden="true"><path d="M16 39C16 39 30 25 30 15a14 14 0 1 0-28 0c0 10 14 24 14 24Z"/><circle cx="16" cy="15" r="5" class="fill-white" stroke="none"/></svg>';

type Leaflet = typeof import('leaflet');

/** Leaflet needs `window`, so it loads in the browser only, and only where a map is shown. */
export const loadLeaflet = async (): Promise<Leaflet> => {
  const [{ default: leaflet }] = await Promise.all([
    import('leaflet'),
    import('leaflet/dist/leaflet.css'),
  ]);
  return leaflet;
};

/** The point is at its lower tip. */
export const markerIcon = (leaflet: Leaflet): DivIcon =>
  leaflet.divIcon({ html: MARKER, className: '', iconSize: [32, 40], iconAnchor: [16, 40] });
