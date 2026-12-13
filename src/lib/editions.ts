import configuration from '../data/editions.json';
export type EditionId = keyof typeof configuration;
export const EDITION_STORAGE_KEY = 'wongo-edition';
export const editions = configuration;

function editionId(value: string | null): EditionId | undefined {
  // Existing QR codes and saved preferences used the old name.
  if (value === 'classic') return 'pat-a-mat';
  if (value === 'pat-a-mat' || value === 'tacustav-2026') return value;
}

/** Explicit QR/link choice wins. No timestamp or expiry is stored. */
export function resolveEdition(search: string, stored: string | null): EditionId {
  const requested = new URLSearchParams(search).get('edition');
  return editionId(requested) ?? editionId(stored) ?? 'pat-a-mat';
}

export function readEdition(): EditionId {
  let stored: string | null = null;
  try { stored = localStorage.getItem(EDITION_STORAGE_KEY); } catch { /* The URL choice also works without storage. */ }
  return resolveEdition(location.search, stored);
}
