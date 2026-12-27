'use client';

import type { Map as LeafletMap } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { loadLeaflet, markerIcon, MAX_ZOOM, OSM_ATTRIBUTION, TILE_URL } from '../../utils/leaflet';
import type { MapPoint } from '../MapPicker';
import { Notice } from '../Notice';

export interface MapViewProps {
  label: string;
  point: MapPoint;
  /** Name of the pin. */
  markerLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  failedLabel: string;
  /** Template of the address of map images. */
  tileUrl?: string;
  /** What the provider of the images asks to show, as HTML. */
  attribution?: string;
  className?: string;
}

const ZOOM = 16;
/** Begins to load a little before it can be seen. */
const NEAR = '200px';

/**
 * Map with one pin. Nothing is loaded, also not from the provider, until the map comes near the
 * visible area. Neither the wheel nor one finger moves it, so that the page can be scrolled.
 */
export function MapView({
  label,
  point: { lng, lat },
  markerLabel,
  zoomInLabel,
  zoomOutLabel,
  failedLabel,
  tileUrl = TILE_URL,
  attribution = OSM_ATTRIBUTION,
  className = 'h-64',
}: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: NEAR },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let map: LeafletMap | undefined;
    loadLeaflet()
      .then((leaflet) => {
        if (cancelled || !container.current) return;
        map = leaflet.map(container.current, {
          zoomControl: false,
          scrollWheelZoom: false,
          dragging: !window.matchMedia?.('(pointer: coarse)').matches,
        });
        map.attributionControl.setPrefix(false);
        leaflet.control.zoom({ zoomInTitle: zoomInLabel, zoomOutTitle: zoomOutLabel }).addTo(map);
        leaflet.tileLayer(tileUrl, { maxZoom: MAX_ZOOM, attribution }).addTo(map);
        map.setView([lat, lng], ZOOM, { animate: false });
        leaflet
          .marker([lat, lng], {
            alt: markerLabel,
            title: markerLabel,
            keyboard: false,
            icon: markerIcon(leaflet),
          })
          .addTo(map);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [near, lng, lat, tileUrl, attribution, markerLabel, zoomInLabel, zoomOutLabel]);

  if (failed) return <Notice>{failedLabel}</Notice>;
  return (
    <div
      className={`isolate overflow-hidden rounded-lg border border-border bg-surface-muted ${className}`}
    >
      <div ref={container} role="region" aria-label={label} className="size-full" />
    </div>
  );
}
