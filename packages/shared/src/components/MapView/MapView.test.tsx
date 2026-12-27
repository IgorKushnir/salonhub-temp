import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapView, type MapViewProps } from './MapView';

let come: () => void;
const disconnect = vi.fn();

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        callback([{ isIntersecting: false }]);
        come = () => callback([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect = disconnect;
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('leaflet');
});

const show = (props: Partial<MapViewProps> = {}) =>
  render(
    <MapView
      label="Map"
      point={{ lng: 30.5, lat: 50.45 }}
      markerLabel="Nails by Anna"
      zoomInLabel="Zoom in"
      zoomOutLabel="Zoom out"
      failedLabel="Could not load the map"
      {...props}
    />,
  );
const zoomIn = () => screen.findByRole('button', { name: 'Zoom in' });
const tiles = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLImageElement>('img.leaflet-tile')].map(({ src }) => src);

/** Uses the real Leaflet. */
describe('MapView', () => {
  it('loads nothing until it comes near', async () => {
    const { container } = show();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(container.querySelector('.leaflet-container')).toBeNull();
    act(() => come());
    await zoomIn();
    expect(disconnect).toHaveBeenCalled();
  });

  it('shows the pin, buttons to zoom and the attribution', async () => {
    const { container } = show();
    act(() => come());
    expect(await zoomIn()).toBeVisible();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeVisible();
    expect(container.querySelector('.leaflet-marker-icon')).toHaveAttribute(
      'title',
      'Nails by Anna',
    );
    expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible();
  });

  it('uses the provider of the settings', async () => {
    const { container } = show({
      tileUrl: 'https://tiles.example/{z}/{x}/{y}.png',
      attribution: '© <a href="https://maps.example">Maps</a>',
    });
    act(() => come());
    expect(await screen.findByRole('link', { name: 'Maps' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'OpenStreetMap' })).not.toBeInTheDocument();
    for (const src of tiles(container)) expect(src).toMatch(/^https:\/\/tiles\.example\/16\//);
  });

  it('leaves the wheel to the page', async () => {
    show();
    act(() => come());
    await zoomIn();
    // `false` means that somebody has called `preventDefault`.
    expect(fireEvent.wheel(screen.getByRole('region', { name: 'Map' }), { deltaY: 100 })).toBe(
      true,
    );
  });

  it.each([true, false])('drags only with a mouse; touch: %s', async (matches) => {
    vi.stubGlobal('matchMedia', () => ({ matches }));
    const { container } = show();
    act(() => come());
    await zoomIn();
    expect(container.querySelector('.leaflet-grab') === null).toBe(matches);
  });

  it('says that it could not be loaded', async () => {
    vi.doMock('leaflet', () => {
      throw new Error('offline');
    });
    vi.resetModules();
    const { MapView: Fresh } = await import('./MapView');
    render(
      <Fresh
        label="Map"
        point={{ lng: 30.5, lat: 50.45 }}
        markerLabel="Anna"
        zoomInLabel="In"
        zoomOutLabel="Out"
        failedLabel="Could not load the map"
      />,
    );
    act(() => come());
    await waitFor(() => expect(screen.getByText('Could not load the map')).toBeVisible());
  });
});
