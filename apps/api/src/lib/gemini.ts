import { searchPlacesNominatim, type PlaceSearchResult } from './places.ts';

export type EnrichedCategory = 'kuliner' | 'date' | 'nonton' | 'kado' | 'lainnya';

export interface EnrichItemInput {
  title?: string | null;
  author_name?: string | null;
  url?: string | null;
  notes?: string | null;
}

export interface EnrichItemResult {
  ok: true;
  ai_enabled: boolean;
  fallback: boolean;
  clean_title: string | null;
  description: string | null;
  category: EnrichedCategory | null;
  place: PlaceSearchResult | null;
}

const VALID_CATEGORIES = new Set<EnrichedCategory>([
  'kuliner',
  'date',
  'nonton',
  'kado',
  'lainnya',
]);

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: unknown }>;
    };
  }>;
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function callGeminiJson(
  prompt: string,
  apiKey: string,
  fetchImpl: typeof fetch,
  timeoutMs = 8000
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetchImpl(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as GeminiCandidateResponse;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string' || !text.trim()) return null;

    return parseJsonObject(text);
  } catch {
    return null;
  }
}

export async function enrichItemWithGemini(
  input: EnrichItemInput,
  apiKey: string | undefined,
  options: { fetchImpl?: typeof fetch; lat?: number; lon?: number } = {}
): Promise<EnrichItemResult> {
  const trimmedKey = apiKey?.trim();
  if (!trimmedKey) {
    return {
      ok: true,
      ai_enabled: false,
      fallback: true,
      clean_title: null,
      description: null,
      category: null,
      place: null,
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const contextLines = [
    input.title ? `Caption/Judul asli: ${input.title}` : '',
    input.author_name ? `Kreator: ${input.author_name}` : '',
    input.notes ? `Catatan pengguna: ${input.notes}` : '',
    input.url ? `URL: ${input.url}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (!contextLines) {
    return {
      ok: true,
      ai_enabled: true,
      fallback: true,
      clean_title: null,
      description: null,
      category: null,
      place: null,
    };
  }

  const prompt = `Kamu adalah asisten perencana date & wishlist di Indonesia (PinDate).
Dari informasi konten TikTok/Instagram berikut, hasilkan JSON ketat dengan field:
- "clean_title": string singkat & rapi maks 65 karakter (buang hashtag #fyp/#viral/emoji berlebihan).
- "description": string 1-2 kalimat santai & informatif dalam Bahasa Indonesia tentang daya tarik tempat/aktivitas ini.
- "category": pilih tepat satu dari "kuliner", "date", "nonton", "kado", "lainnya".
- "place_name": nama tempat singkat di Indonesia bila konten merujuk ke lokasi fisik di Indonesia (contoh: "M Bloc Space"), atau null jika bukan tempat fisik / berada di luar Indonesia.
- "place_query": nama tempat + jalan/area/kota di Indonesia yang mudah dicari di peta (contoh: "M Bloc Space, Kebayoran Baru, Jakarta Selatan"), atau null jika tidak diketahui / di luar Indonesia.

Data konten:
${contextLines}`;

  const parsed = await callGeminiJson(prompt, trimmedKey, fetchImpl);
  if (!parsed) {
    return {
      ok: true,
      ai_enabled: true,
      fallback: true,
      clean_title: null,
      description: null,
      category: null,
      place: null,
    };
  }

  const cleanTitle =
    typeof parsed.clean_title === 'string' && parsed.clean_title.trim()
      ? parsed.clean_title.trim().slice(0, 120)
      : null;

  const description =
    typeof parsed.description === 'string' && parsed.description.trim()
      ? parsed.description.trim().slice(0, 280)
      : null;

  const rawCategory =
    typeof parsed.category === 'string'
      ? (parsed.category.trim().toLowerCase() as EnrichedCategory)
      : null;
  const category =
    rawCategory && VALID_CATEGORIES.has(rawCategory) ? rawCategory : null;

  const placeQuery =
    typeof parsed.place_query === 'string' && parsed.place_query.trim()
      ? parsed.place_query.trim()
      : typeof parsed.place_name === 'string' && parsed.place_name.trim()
        ? parsed.place_name.trim()
        : null;

  let place: PlaceSearchResult | null = null;
  if (placeQuery) {
    const candidates = await searchPlacesNominatim(placeQuery, {
      lat: options.lat,
      lon: options.lon,
      fetchImpl,
    });
    if (candidates[0]) {
      place = {
        ...candidates[0],
        place_name:
          typeof parsed.place_name === 'string' && parsed.place_name.trim()
            ? parsed.place_name.trim()
            : candidates[0].place_name,
      };
    }
  }

  return {
    ok: true,
    ai_enabled: true,
    fallback: !(cleanTitle || description || category || place),
    clean_title: cleanTitle,
    description,
    category,
    place,
  };
}

export async function expandIndonesianPlaceWithGemini(
  rawQuery: string,
  apiKey: string | undefined,
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  const trimmedKey = apiKey?.trim();
  if (!trimmedKey || rawQuery.trim().length < 2) return null;

  const prompt = `Pengguna sedang mencari tempat di Indonesia: "${rawQuery.trim()}".
Jika tempat tersebut ada di Indonesia, kembalikan JSON {"indonesian_query": "Nama Tempat, Kecamatan/Area, Kota, Indonesia"}.
Jika bukan tempat di Indonesia atau tidak diketahui, kembalikan {"indonesian_query": null}.`;

  const parsed = await callGeminiJson(prompt, trimmedKey, fetchImpl, 5000);
  if (typeof parsed?.indonesian_query === 'string' && parsed.indonesian_query.trim()) {
    return parsed.indonesian_query.trim();
  }
  return null;
}
