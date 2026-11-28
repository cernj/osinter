// City search with suggestions while typing. Uses the Open-Meteo geocoding API
// (GeoNames data, CC-BY 4.0), called directly from the browser.
import { flagEmoji } from '../lib/codes';

export interface City { name: string; region: string; country: string; countryCode: string; lat: number; lon: number }

interface ApiResult {
  name: string; latitude: number; longitude: number; country?: string; country_code?: string;
  admin1?: string; population?: number;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function searchCities(query: string, signal?: AbortSignal): Promise<City[]> {
  const lang = (navigator.language || 'en').split('-')[0];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=${encodeURIComponent(lang)}&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`geocoding answered ${res.status}`);
  const data = (await res.json()) as { results?: ApiResult[] };
  // The API ranks by name similarity. Larger places first is what a person expects
  // when only a few letters are typed; the sort is stable, so ties keep the API order.
  return (data.results ?? [])
    .slice()
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
    .slice(0, 8)
    .map((r) => ({
      name: r.name, region: r.admin1 && r.admin1 !== r.name ? r.admin1 : '', country: r.country ?? '',
      countryCode: (r.country_code ?? '').toUpperCase(), lat: r.latitude, lon: r.longitude,
    }));
}

export function initCitySearch(input: HTMLInputElement, list: HTMLElement, onPick: (city: City) => void) {
  let items: City[] = [];
  let active = -1;
  let timer: number | undefined;
  let pending: AbortController | null = null;

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };
  const message = (text: string) => {
    items = [];
    list.innerHTML = `<li class="city-note" role="option" aria-disabled="true">${esc(text)}</li>`;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const paint = () => {
    list.innerHTML = items.map((c, i) => `<li role="option" id="city-opt-${i}" data-i="${i}" aria-selected="${i === active}">
      <span class="city-name">${flagEmoji(c.countryCode)} ${esc(c.name)}</span>
      <span class="city-where">${esc([c.region, c.country].filter(Boolean).join(', '))}</span></li>`).join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) input.setAttribute('aria-activedescendant', `city-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
  };
  const choose = (i: number) => {
    const c = items[i];
    if (!c) return;
    input.value = c.name;
    close();
    onPick(c);
  };

  const run = async () => {
    const q = input.value.trim();
    pending?.abort();
    if (q.length < 2) { close(); return; }
    pending = new AbortController();
    try {
      items = await searchCities(q, pending.signal);
      active = -1;
      if (items.length) paint(); else message('No place found. Try a longer or different spelling.');
    } catch (err) {
      if ((err as Error).name !== 'AbortError') message('City search is unavailable right now.');
    }
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 220);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      paint();
    } else if (e.key === 'Enter') {
      e.preventDefault(); // never submit the coordinates form from here
      if (items.length) choose(active >= 0 ? active : 0);
    } else if (e.key === 'Escape') {
      close();
    }
  });
  // pointerdown, not click: the choice must land before the input loses focus.
  list.addEventListener('pointerdown', (e) => {
    const li = (e.target as Element).closest<HTMLElement>('li[data-i]');
    if (li) { e.preventDefault(); choose(Number(li.dataset.i)); }
  });
  input.addEventListener('blur', () => window.setTimeout(close, 120));
  input.addEventListener('focus', () => { if (items.length) paint(); });
}
