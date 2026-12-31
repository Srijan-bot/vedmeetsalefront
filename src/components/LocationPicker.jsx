import { Loader2, MapPin, Navigation, Search } from 'lucide-react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n/language';
import { addressAt, mapStyleUrl, searchPlaces, toAddress } from '@/services/geocoding';
import Button from './Button';

const INDIA = { center: [78.9629, 20.5937], zoom: 4 };
const STREET_ZOOM = 16;
const MIN_QUERY_LENGTH = 3;
const SEARCH_DELAY_MS = 500;

/**
 * Map with address search. The pin stays in the middle and the map moves under it.
 * Load it with React.lazy: the map library is large.
 */
export default function LocationPicker({ onSelectAddress, onCancel }) {
  const container = useRef(null);
  const map = useRef(null);
  const searchTimer = useRef(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [address, setAddress] = useState(null);

  useEffect(() => {
    const instance = new maplibregl.Map({ container: container.current, style: mapStyleUrl, attributionControl: false, ...INDIA });
    map.current = instance;
    instance.addControl(new maplibregl.NavigationControl(), 'top-right');

    instance.on('moveend', async () => {
      const { lng, lat } = instance.getCenter();
      setBusy(true);
      try {
        const found = await addressAt(lng, lat);
        if (found && map.current === instance) {
          setAddress(found);
          setQuery(found.full_address);
        }
      } catch (error) {
        console.error('Reverse Geocoding error:', error);
      } finally {
        setBusy(false);
      }
    });

    return () => {
      map.current = null;
      clearTimeout(searchTimer.current);
      instance.remove();
    };
  }, []);

  async function search(text) {
    setBusy(true);
    try {
      setResults(await searchPlaces(text));
    } catch (error) {
      console.error('MapTiler search error:', error);
    } finally {
      setBusy(false);
    }
  }

  function handleQueryChange(event) {
    const text = event.target.value;
    setQuery(text);
    clearTimeout(searchTimer.current);
    if (text.length >= MIN_QUERY_LENGTH) searchTimer.current = setTimeout(() => search(text), SEARCH_DELAY_MS);
    else setResults([]);
  }

  function clearQuery() {
    setQuery('');
    setResults([]);
  }

  const flyTo = (center) => map.current?.flyTo({ center, zoom: STREET_ZOOM });

  function selectResult(feature) {
    const found = toAddress(feature);
    setAddress(found);
    setQuery(found.full_address);
    setResults([]);
    flyTo(feature.center);
  }

  function goToCurrentLocation() {
    navigator.geolocation?.getCurrentPosition(({ coords }) => flyTo([coords.longitude, coords.latitude]));
  }

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-sage-100 w-full max-w-4xl mx-auto overflow-hidden flex flex-col h-[80vh]">
      <div className="p-4 border-b border-sage-100 flex justify-between items-center bg-white z-10 relative">
        <h3 className="font-serif font-bold text-xl text-sage-900 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-saffron-500" />
          {t('Choose the place on the map')}
        </h3>
        <Button type="button" variant="ghost" onClick={onCancel}>{t('Close')}</Button>
      </div>

      <div className="flex-1 relative">
        <div ref={container} className="w-full h-full" />

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10 mb-8">
          <MapPin className="w-10 h-10 text-saffron-600 drop-shadow-lg fill-current pb-2" />
        </div>

        <div className="absolute top-4 left-4 right-4 z-20 max-w-md">
          <div className="relative shadow-lg rounded-xl">
            <input
              type="text"
              value={query}
              onChange={handleQueryChange}
              placeholder={t('Search your area')}
              className="w-full pl-10 pr-10 py-3 bg-white border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-400"
            />
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400">
              {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            </div>
            {query && !busy && (
              <button
                type="button"
                aria-label={t('Clear search')}
                onClick={clearQuery}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                x
              </button>
            )}
          </div>

          {results.length > 0 && (
            <div className="mt-2 bg-white rounded-xl shadow-lg border border-sage-100 max-h-60 overflow-y-auto">
              {results.map((feature) => (
                <button
                  key={feature.id}
                  type="button"
                  onClick={() => selectResult(feature)}
                  className="w-full text-left p-3 hover:bg-sage-50 border-b border-stone-50 last:border-0 transition-colors flex items-start gap-3"
                >
                  <MapPin className="w-4 h-4 text-stone-400 mt-1 shrink-0" />
                  <div>
                    <p className="font-medium text-sage-900 text-sm">{feature.text}</p>
                    <p className="text-xs text-stone-500 truncate">{feature.place_name}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={goToCurrentLocation}
          className="absolute bottom-4 right-4 bg-white p-3 rounded-full shadow-lg border border-sage-100 hover:bg-sage-50 z-10"
          title={t('Use my current location')}
        >
          <Navigation className="w-6 h-6 text-sage-600" />
        </button>
      </div>

      <div className="p-6 border-t border-sage-100 bg-white z-10">
        <div className="mb-4">
          <p className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-1">{t('Chosen place')}</p>
          <p className="text-lg font-medium text-sage-900">{address?.full_address || t('Move the map until the pin is on the place')}</p>
        </div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
          <Button type="button" onClick={() => onSelectAddress(address)} disabled={!address}>{t('Use this place')}</Button>
        </div>
      </div>
    </div>
  );
}
