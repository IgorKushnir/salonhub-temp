import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapPicker, type MapPickerProps, type MapPoint } from './MapPicker';

const kyiv = { center: { lng: 30.5234, lat: 50.4501 }, zoom: 12 };
const onChange = vi.fn();
beforeEach(() => vi.clearAllMocks());

function Example({ value: initial = null, ...props }: Partial<MapPickerProps>) {
  const [value, setValue] = useState(initial);
  return (
    <MapPicker
      label="Place on the map"
      value={value}
      onChange={(point) => {
        onChange(point);
        setValue(point);
      }}
      view={kyiv}
      markerLabel="Salon"
      zoomInLabel="Zoom in"
      zoomOutLabel="Zoom out"
      placeLabel="Place the point in the center"
      failedLabel="Could not load the map"
      retryLabel="Try again"
      {...props}
    />
  );
}
const map = () => screen.getByRole('region', { name: 'Place on the map' });
const place = () => screen.getByRole('button', { name: 'Place the point in the center' });
const marker = () => screen.queryByRole('button', { name: 'Salon' });
/** Uses the real Leaflet, which loads after the first render. */
const show = async (props: Partial<MapPickerProps> = {}) => {
  const view = render(<Example {...props} />);
  await waitFor(() => expect(place()).toBeEnabled());
  return view;
};
const lastPoint = () => onChange.mock.lastCall![0] as MapPoint;

describe('MapPicker', () => {
  it('credits the map and the city list', async () => {
    await show();
    expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/copyright',
    );
    // Leaving the page would lose what was entered in the form.
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noreferrer');
    }
    expect(screen.getByRole('link', { name: 'GeoNames' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeVisible();
  });

  it('says that the map did not load, and loads it again', async () => {
    vi.resetModules();
    vi.doMock('leaflet/dist/leaflet.css', () => {
      throw new Error('offline');
    });
    render(<Example />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the map');
    expect(place()).toBeDisabled();
    vi.doUnmock('leaflet/dist/leaflet.css');
    vi.resetModules();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(place()).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('places the point with a click', async () => {
    await show();
    expect(marker()).not.toBeInTheDocument();
    fireEvent.click(map(), { clientX: 0, clientY: 0 });
    // The map has no size in tests, so its corner is also its center.
    expect(lastPoint().lng).toBeCloseTo(30.5234, 2);
    expect(lastPoint().lat).toBeCloseTo(50.4501, 2);
    expect(marker()).toBeInTheDocument();
  });

  it('places the point in the center without a mouse', async () => {
    await show();
    map().focus();
    expect(map()).toHaveFocus();
    place().focus();
    await userEvent.keyboard('{Enter}');
    expect(lastPoint()).toEqual({ lng: 30.5234, lat: 50.4501 });
    expect(marker()).toBeInTheDocument();
  });

  it('reports where the marker was dragged', async () => {
    await show({ value: kyiv.center });
    const pin = await screen.findByRole('button', { name: 'Salon' });
    fireEvent.mouseDown(pin, { clientX: 0, clientY: 0, which: 1 });
    fireEvent.mouseMove(document.body, { clientX: 40, clientY: 40, buttons: 1 });
    fireEvent.mouseUp(document.body, { clientX: 40, clientY: 40 });
    await waitFor(() => expect(onChange).toHaveBeenCalledOnce());
    expect(lastPoint().lng).toBeGreaterThan(30.5234);
    expect(lastPoint().lat).toBeLessThan(50.4501);
  });

  it('moves to another view, and to the whole country without one', async () => {
    const { rerender } = await show();
    rerender(<Example view={{ center: { lng: 24.0316, lat: 49.8429 }, zoom: 12 }} />);
    await userEvent.click(place());
    expect(lastPoint()).toEqual({ lng: 24.0316, lat: 49.8429 });
    rerender(<Example view={null} />);
    await userEvent.click(place());
    expect(lastPoint().lng).toBeCloseTo(31.2, 0);
    expect(lastPoint().lat).toBeCloseTo(48.5, 0);
  });

  it('shows and removes the marker from outside', async () => {
    const props = { onChange, view: kyiv, label: 'Place on the map', markerLabel: 'Salon' };
    const labels = {
      zoomInLabel: 'In',
      zoomOutLabel: 'Out',
      placeLabel: 'Place',
      failedLabel: 'Failed',
      retryLabel: 'Again',
    };
    const ui = (value: MapPoint | null) => <MapPicker {...props} {...labels} value={value} />;
    const { rerender } = render(ui(kyiv.center));
    await waitFor(() => expect(marker()).toBeInTheDocument());
    rerender(ui(null));
    expect(marker()).not.toBeInTheDocument();
  });

  it('shows the hint, or the error instead of it', async () => {
    const { rerender } = await show({ hint: 'Click the map' });
    expect(map()).toHaveAccessibleDescription('Click the map');
    rerender(<Example hint="Click the map" error="Place the point" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Place the point');
    expect(map()).toHaveAccessibleDescription('Place the point');
  });

  it('takes the map images from the given address', async () => {
    await show({ tileUrl: 'https://tiles.example/{z}/{x}/{y}.png' });
    await waitFor(() => expect(map().querySelector('img')).not.toBeNull());
    expect(map().querySelector('img')).toHaveAttribute(
      'src',
      expect.stringMatching(/^https:\/\/tiles\.example\/12\//),
    );
  });

  it('survives mounting twice in strict mode', async () => {
    render(
      <StrictMode>
        <Example value={kyiv.center} />
      </StrictMode>,
    );
    await waitFor(() => expect(marker()).toBeInTheDocument());
    expect(screen.getAllByRole('button', { name: 'Zoom in' })).toHaveLength(1);
  });
});
