import { env } from '@/config/env';

const API = 'https://api.maptiler.com';
const INDIA_BBOX = '68.1,6.5,97.4,35.5';

export const mapStyleUrl = `${API}/maps/streets-v2/style.json?key=${env.mapTilerKey}`;

async function geocode(term, params = '') {
  const response = await fetch(`${API}/geocoding/${term}.json?key=${env.mapTilerKey}${params}`);
  const { features } = await response.json();
  return features ?? [];
}

/** Places in India matching the text. */
export const searchPlaces = (text) => geocode(encodeURIComponent(text), `&bbox=${INDIA_BBOX}`);

/** Converts a MapTiler result to the shape stored in user_addresses. */
export function toAddress(feature) {
  const part = (...types) => {
    for (const type of types) {
      const text = feature.context?.find((item) => item.id.startsWith(type))?.text;
      if (text) return text;
    }
    return '';
  };
  return {
    full_address: feature.place_name,
    street: feature.text,
    city: part('place', 'municipality'),
    state: part('region', 'province'),
    zip_code: part('postal_code'),
    country: part('country'),
    coordinates: feature.center,
  };
}

/** Nearest address, keeping the exact point asked for. Null when nothing is found. */
export async function addressAt(lng, lat) {
  const [feature] = await geocode(`${lng},${lat}`);
  return feature ? { ...toAddress(feature), coordinates: [lng, lat] } : null;
}
