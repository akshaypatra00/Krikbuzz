import { getConfig } from '../config.js';
import { NewsCache } from '../models/NewsCache.js';

const CACHE_KEY = 'cricket';

let memoryCache = null;
let inFlight = null;

function hasArticles(entry) {
  return Boolean(entry?.fetchedAt && Array.isArray(entry.articles) && entry.articles.length > 0);
}

async function fetchFromGNews() {
  const { gnewsApiKey } = getConfig();
  if (!gnewsApiKey) {
    const error = new Error('GNews is not configured. Add GNEWS_API_KEY to .env.');
    error.status = 503;
    throw error;
  }

  const url = `https://gnews.io/api/v4/search?q=cricket&lang=en&max=10&sortby=publishedAt&apikey=${encodeURIComponent(gnewsApiKey)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail = body?.errors?.[0] || body?.message || `GNews returned ${response.status}`;
    const error = new Error(`Could not fetch cricket news. ${detail}`);
    error.status = 502;
    throw error;
  }

  const data = await response.json();
  const articles = (data.articles || []).map((item, idx) => ({
    id: item.url || `gnews-${idx}`,
    title: item.title,
    description: item.description || '',
    url: item.url,
    image: item.image || '',
    publishedAt: item.publishedAt,
    source: item.source?.name || 'Cricket News',
  }));

  const fetchedAt = new Date();
  memoryCache = { articles, fetchedAt };
  await NewsCache.updateOne(
    { key: CACHE_KEY },
    { $set: { articles, fetchedAt } },
    { upsert: true },
  );

  return { articles, fetchedAt: fetchedAt.toISOString(), cached: false };
}

export async function getCricketNews({ refresh = false } = {}) {
  if (!refresh) {
    if (hasArticles(memoryCache)) {
      return {
        articles: memoryCache.articles,
        fetchedAt: new Date(memoryCache.fetchedAt).toISOString(),
        cached: true,
      };
    }

    const dbEntry = await NewsCache.findOne({ key: CACHE_KEY }).lean();
    if (hasArticles(dbEntry)) {
      memoryCache = { articles: dbEntry.articles, fetchedAt: dbEntry.fetchedAt };
      return {
        articles: memoryCache.articles,
        fetchedAt: new Date(memoryCache.fetchedAt).toISOString(),
        cached: true,
      };
    }
  }

  if (!inFlight) {
    inFlight = fetchFromGNews().finally(() => {
      inFlight = null;
    });
  }

  try {
    return await inFlight;
  } catch (err) {
    if (hasArticles(memoryCache)) {
      return {
        articles: memoryCache.articles,
        fetchedAt: new Date(memoryCache.fetchedAt).toISOString(),
        cached: true,
        stale: true,
      };
    }
    throw err;
  }
}
