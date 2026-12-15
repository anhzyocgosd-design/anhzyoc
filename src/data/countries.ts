import rawCountries from 'flag-icons/country.json';

export interface CountryFlagOption {
  code: string;
  name: string;
  continent: string;
  capital: string;
}

interface RawCountryRecord {
  code: string;
  name: string;
  continent?: string;
  capital?: string;
  iso?: boolean;
}

export const WORLD_CONTINENTS = [
  'All',
  'Asia',
  'Africa',
  'Europe',
  'North America',
  'South America',
  'Oceania',
] as const;

export type ContinentFilter = (typeof WORLD_CONTINENTS)[number];

const parsedCountries: CountryFlagOption[] = (rawCountries as RawCountryRecord[])
  .filter((c) => c.iso === true && Boolean(c.code) && Boolean(c.name))
  .map((c) => ({
    code: c.code.toLowerCase(),
    name: c.name,
    continent: c.continent || 'Other',
    capital: c.capital || '',
  }))
  .sort((a, b) => {
    if (a.code === 'th') return -1;
    if (b.code === 'th') return 1;
    return a.name.localeCompare(b.name);
  });

export const ALL_COUNTRIES: CountryFlagOption[] = parsedCountries;

export function getCountryFlagUrl(code: string): string {
  const clean = (code || 'th').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  return `/assets/flags/${clean || 'th'}.svg`;
}

export function findCountryByCode(code: string): CountryFlagOption {
  const clean = (code || 'th').trim().toLowerCase();
  return (
    ALL_COUNTRIES.find((c) => c.code === clean) || {
      code: 'th',
      name: 'Thailand',
      continent: 'Asia',
      capital: 'Bangkok',
    }
  );
}
