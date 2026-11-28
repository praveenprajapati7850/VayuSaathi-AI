import type { LocationPoint } from '../types/air';

/** Default initial location (New Delhi, India) when no saved user preference exists. */
export const DEFAULT_LOCATION: Readonly<LocationPoint> = Object.freeze({
  id: 'delhi-in',
  name: 'New Delhi',
  region: 'Delhi NCR',
  country: 'India',
  lat: 28.6139,
  lon: 77.209,
  timezone: 'Asia/Kolkata',
});

/** Curated preset Indian metropolitan cities for instant location selection and Trie indexing. */
export const PRESET_LOCATIONS: readonly LocationPoint[] = Object.freeze([
  DEFAULT_LOCATION,
  Object.freeze({
    id: 'mumbai-in',
    name: 'Mumbai',
    region: 'Maharashtra',
    country: 'India',
    lat: 19.076,
    lon: 72.8777,
    timezone: 'Asia/Kolkata',
  }),
  Object.freeze({
    id: 'bengaluru-in',
    name: 'Bengaluru',
    region: 'Karnataka',
    country: 'India',
    lat: 12.9716,
    lon: 77.5946,
    timezone: 'Asia/Kolkata',
  }),
  Object.freeze({
    id: 'pune-in',
    name: 'Pune',
    region: 'Maharashtra',
    country: 'India',
    lat: 18.5204,
    lon: 73.8567,
    timezone: 'Asia/Kolkata',
  }),
  Object.freeze({
    id: 'kolkata-in',
    name: 'Kolkata',
    region: 'West Bengal',
    country: 'India',
    lat: 22.5726,
    lon: 88.3639,
    timezone: 'Asia/Kolkata',
  }),
  Object.freeze({
    id: 'chennai-in',
    name: 'Chennai',
    region: 'Tamil Nadu',
    country: 'India',
    lat: 13.0827,
    lon: 80.2707,
    timezone: 'Asia/Kolkata',
  }),
  Object.freeze({
    id: 'hyderabad-in',
    name: 'Hyderabad',
    region: 'Telangana',
    country: 'India',
    lat: 17.385,
    lon: 78.4867,
    timezone: 'Asia/Kolkata',
  }),
  Object.freeze({
    id: 'ahmedabad-in',
    name: 'Ahmedabad',
    region: 'Gujarat',
    country: 'India',
    lat: 23.0225,
    lon: 72.5714,
    timezone: 'Asia/Kolkata',
  }),
]);
