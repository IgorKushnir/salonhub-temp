'use client';

import type { Map as LeafletMap, Marker } from 'leaflet';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../Button';
import { Notice } from '../Notice';

export interface MapPoint {
  lng: number;
  lat: number;
}

/** Part of the map to show. A new object moves the map, also when it has the same values. */
export interface MapView {
  center: MapPoint;
  zoom: number;
}

export interface MapPickerProps {
  label: string;
  /** The chosen point, or `null` when there is none yet. */
  value: MapPoint | null;
  onChange: (point: MapPoint) => void;
  /** `null` shows the whole of Ukraine. */
  view: MapView | null;
  hint?: string;
  error?: string;
  markerLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  /** Button that puts the marker in the middle, for people who do not use a mouse. */
  placeLabel: string;
  /** Shown with a retry button when the map could not be loaded. */
  failedLabel: string;
  retryLabel: string;
  /** Template of the address of map images. */
  tileUrl?: string;
}

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const UKRAINE: [[number, number], [number, number]] = [
  [44.3, 22.1],
  [52.4, 40.3],
];
/** Required by the licenses of the map and of the city centers. */
const ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, <a href="https://www.geonames.org" target="_blank" rel="noreferrer">GeoNames</a>';
const MARKER =
  '<svg viewBox="0 0 32 40" class="size-full fill-primary stroke-white" stroke-width="2" aria-hidden="true"><path d="M16 39C16 39 30 25 30 15a14 14 0 1 0-28 0c0 10 14 24 14 24Z"/><circle cx="16" cy="15" r="5" class="fill-white" stroke="none"/></svg>';

/** About 10 cm; more digits only make the stored value noisy. */
const round = (value: number) => Math.round(value * 1e6) / 1e6;
const toPoint = ({ lng, lat }: MapPoint): MapPoint => ({ lng: round(lng), lat: round(lat) });

/** OpenStreetMap map where the user places one point by a click, by dragging or with the keyboard. */
export function MapPicker({
  label,
  value,
  onChange,
  view,
  hint,
  error,
  markerLabel,
  zoomInLabel,
  zoomOutLabel,
  placeLabel,
  failedLabel,
  retryLabel,
  tileUrl = TILE_URL,
}: MapPickerProps) {
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const markerRef = useRef<Marker | null>(null);
  const [ready, setReady] = useState<{ map: LeafletMap; leaflet: typeof import('leaflet') } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | undefined;
    // Leaflet needs `window`, so it loads in the browser only, and only where a map is shown.
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([{ default: leaflet }]) => {
        if (cancelled || !container.current) return;
        map = leaflet.map(container.current, { zoomControl: false, scrollWheelZoom: false });
        map.attributionControl.setPrefix(false);
        leaflet.control.zoom({ zoomInTitle: zoomInLabel, zoomOutTitle: zoomOutLabel }).addTo(map);
        leaflet.tileLayer(tileUrl, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
        map.fitBounds(UKRAINE, { animate: false });
        map.on('click', (event) => latest.current(toPoint(event.latlng.wrap())));
        // The wheel scrolls the page until the user starts to work with the map.
        map.on('focus', () => map?.scrollWheelZoom.enable());
        map.on('blur', () => map?.scrollWheelZoom.disable());
        setReady({ map, leaflet });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      markerRef.current = null;
      setReady(null);
      map?.remove();
    };
  }, [tileUrl, zoomInLabel, zoomOutLabel, attempt]);

  useEffect(() => {
    if (!ready) return;
    if (view) ready.map.setView(view.center, view.zoom, { animate: false });
    else ready.map.fitBounds(UKRAINE, { animate: false });
  }, [ready, view]);

  useEffect(() => {
    if (!ready) return;
    const { map, leaflet } = ready;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
    } else if (markerRef.current) {
      markerRef.current.setLatLng(value);
    } else {
      const marker = leaflet.marker(value, {
        draggable: true,
        alt: markerLabel,
        title: markerLabel,
        icon: leaflet.divIcon({
          html: MARKER,
          className: '',
          iconSize: [32, 40],
          iconAnchor: [16, 40],
        }),
      });
      marker.on('dragend', () => latest.current(toPoint(marker.getLatLng().wrap())));
      markerRef.current = marker.addTo(map);
    }
  }, [ready, value, markerLabel]);

  const message = error ?? hint;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-text-primary">{label}</span>
      <div
        className={`relative isolate h-80 overflow-hidden rounded-lg border bg-surface-muted focus-within:ring-2 focus-within:ring-primary-200 ${
          error ? 'border-danger' : 'border-border'
        }`}
      >
        <div
          ref={container}
          role="region"
          aria-label={label}
          aria-describedby={message ? `${id}-message` : undefined}
          className="z-0 size-full"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-4 -translate-1/2 rounded-full border-2 border-primary opacity-50"
        />
        {failed ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-4">
            <Notice tone="error">{failedLabel}</Notice>
            <Button
              variant="primary-outline"
              onClick={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              {retryLabel}
            </Button>
          </div>
        ) : null}
      </div>
      {message ? (
        <p
          id={`${id}-message`}
          role={error ? 'alert' : undefined}
          className={`m-0 text-xs ${error ? 'text-danger' : 'text-text-secondary'}`}
        >
          {message}
        </p>
      ) : null}
      <Button
        variant="primary-outline"
        disabled={!ready}
        onClick={() => {
          if (ready) onChange(toPoint(ready.map.getCenter().wrap()));
        }}
      >
        {placeLabel}
      </Button>
    </div>
  );
}
