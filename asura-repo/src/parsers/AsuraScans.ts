import { load } from 'cheerio';
import axios from 'axios';
import {
  MangaParser,
  ISearch,
  IMangaInfo,
  IMangaResult,
  MediaStatus,
  IMangaChapterPage,
  IMangaChapter,
} from '../models';

interface MangaDexRelationship {
  id: string;
  type: string;
  attributes?: Record<string, any>;
}

class AsuraScans extends MangaParser {
  override readonly name = 'AsuraScans';
  protected override baseUrl = 'https://asurascans.com';
  private readonly fallbackProxies = [
    'https://goodproxy.goodproxy.workers.dev/fetch?url='
  ];
  private currentProxyIndex = -1;
  protected override logo = 'https://asurascans.com/favicon.ico';
  protected override classPath = 'MANGA.AsuraScans';

  constructor() {
    super();
    this.client.defaults.headers.common['User-Agent'] =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
    this.client.defaults.headers.common['Accept'] =
      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8';
    this.client.defaults.headers.common['Accept-Language'] = 'en-US,en;q=0.9';
    this.client.defaults.headers.common['Referer'] = 'https://asurascans.com/';
  }

  private getProxiedUrl(path: string): string {
    const cleanPath = path.replace(/^\/+/, '');
    const target = cleanPath ? `${this.baseUrl}/${cleanPath}` : `${this.baseUrl}/`;
    if (this.currentProxyIndex < 0) {
      return target;
    }
    const proxy = this.fallbackProxies[this.currentProxyIndex % this.fallbackProxies.length];
    return `${proxy}${encodeURIComponent(target)}`;
  }

  protected async requestWithFallback<T = any>(path: string): Promise<T> {
    try {
      this.currentProxyIndex = -1;
      return await this.request<T>(this.getProxiedUrl(path));
    } catch (error: any) {
      if (
        !error.response ||
        error.response.status === 403 ||
        error.response.status === 429 ||
        error.code === 'ECONNRESET' ||
        error.code === 'ETIMEDOUT' ||
        error.code === 'ERR_NETWORK'
      ) {
        this.currentProxyIndex = 0;
        return await this.request<T>(this.getProxiedUrl(path));
      }
      throw error;
    }
  }

  private extractSlug(href: string): string {
    if (!href) return '';
    return href
      .replace(/^https?:\/\/[^/]+/, '')
      .replace(/^\/?(comics|series)\//, '')
      .split('/')[0]
      .split('?')[0];
  }

  private slugToSearchTitle(slug: string): string {
    // Strip trailing 8-char hex token like -a2cee785
    const withoutToken = slug.replace(/-[a-f0-9]{6,10}$/i, '');
    return withoutToken.replace(/-/g, ' ').trim();
  }

  async getLatestUpdates(page: number = 1): Promise<ISearch<IMangaResult>> {
    if (page > 1) {
      return this.getSeries(page);
    }

    const data = await this.requestWithFallback<string>('');
    const $ = load(data);
    const seen = new Set<string>();
    const results: (IMangaResult & { chapters?: IMangaChapter[] })[] = [];

    $('div.grid.grid-cols-12')
      .filter((_, el) => $(el).find('a[href*="/chapter/"]').length > 0)
      .each((_, ele) => {
        const container = $(ele);
        const comicLinks = container.find('a[href^="/comics/"]');
        const href = comicLinks.first().attr('href') || '';
        const mangaId = this.extractSlug(href);
        if (!mangaId || seen.has(mangaId)) return;
        seen.add(mangaId);

        const imgEl = container.find('img').first();
        const title =
          comicLinks
            .filter((__, a) => $(a).find('img').length === 0 && !$(a).attr('href')?.includes('/chapter/'))
            .first()
            .text()
            .trim() ||
          imgEl.attr('alt')?.trim() ||
          mangaId;

        const image = imgEl.attr('src') || imgEl.attr('data-src');

        const chapters: IMangaChapter[] = [];
        container.find('a[href*="/chapter/"]').each((__, chapEl) => {
          const chapLink = $(chapEl);
          const chapHref = chapLink.attr('href') || '';
          const chapMatch = chapHref.match(/\/chapter\/([^/?#]+)/);
          const chapNum = chapMatch ? chapMatch[1] : '';
          const rawText = chapLink.text().replace(/\s+/g, ' ').trim();
          // Strip "Chapter <num>" prefix first so "<num>" never merges with "<N> days ago"
          const escapedNum = chapNum.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const afterChap = chapNum
            ? rawText.replace(new RegExp(`chapter\\s*${escapedNum}`, 'i'), '').trim()
            : rawText;
          const timeMatch = afterChap.match(/(\d+\s+(?:second|minute|hour|day|week|month|year)s?\s+ago|last\s+week|last\s+month|yesterday|just\s+now)/i);
          const releaseDate = timeMatch ? timeMatch[1] : '';
          const chapTitle = chapNum ? `Chapter ${chapNum}` : rawText;

          if (chapNum) {
            chapters.push({
              id: `${mangaId}/chapter/${chapNum}`,
              title: chapTitle,
              releaseDate,
            });
          }
        });

        results.push({
          id: mangaId,
          title,
          image,
          status: MediaStatus.ONGOING,
          latestChapter: chapters[0]?.title,
          chapters,
          rating: '',
        });
      });

    results.sort(
      (a, b) =>
        this.parseAgeMs(a.chapters?.[0]?.releaseDate) -
        this.parseAgeMs(b.chapters?.[0]?.releaseDate)
    );

    return {
      currentPage: page,
      hasNextPage: results.length > 0,
      results,
    };
  }

  private parseAgeMs(value?: string): number {
    if (!value) return Number.POSITIVE_INFINITY;
    const s = value.trim().toLowerCase();
    if (!s) return Number.POSITIVE_INFINITY;
    if (s === 'just now') return 0;
    if (s === 'yesterday') return 86_400_000;
    if (s === 'last week') return 7 * 86_400_000;
    if (s === 'last month') return 30 * 86_400_000;

    const match = s.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
    if (match) {
      const n = parseInt(match[1], 10);
      const unitMs: Record<string, number> = {
        second: 1000,
        minute: 60_000,
        hour: 3_600_000,
        day: 86_400_000,
        week: 7 * 86_400_000,
        month: 30 * 86_400_000,
        year: 365 * 86_400_000,
      };
      return n * (unitMs[match[2]] || 86_400_000);
    }

    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : Math.max(0, Date.now() - parsed);
  }

  async getPopularToday(): Promise<ISearch<IMangaResult>> {
    const data = await this.requestWithFallback<string>('');
    const $ = load(data);
    const seen = new Set<string>();
    const results: IMangaResult[] = [];

    $('.embla-hero__slide').each((_, ele) => {
      const container = $(ele);
      const link = container.find('a[href^="/comics/"]').first();
      const href = link.attr('href') || '';
      const mangaId = this.extractSlug(href);
      if (!mangaId || seen.has(mangaId)) return;
      seen.add(mangaId);

      const img = container.find('img').first();
      const title = img.attr('alt')?.trim() || container.find('h2, h3, span').last().text().trim() || mangaId;
      const image = img.attr('src') || img.attr('data-src');
      const rating = container.find('span, p').filter((__, el) => /^\d+(\.\d+)?$/.test($(el).text().trim())).first().text().trim();

      results.push({
        id: mangaId,
        title,
        image,
        status: MediaStatus.ONGOING,
        rating: rating || '9.8',
      });
    });

    return {
      currentPage: 1,
      hasNextPage: false,
      results,
    };
  }

  private parseBrowseCards(html: string, page: number): ISearch<IMangaResult> {
    const $ = load(html);
    const seen = new Set<string>();
    const results: IMangaResult[] = [];

    $('a[href^="/comics/"]')
      .filter((_, el) => $(el).find('img').length > 0 && !$(el).attr('href')?.includes('/chapter/'))
      .each((_, ele) => {
        const link = $(ele);
        const href = link.attr('href') || '';
        const mangaId = this.extractSlug(href);
        if (!mangaId || seen.has(mangaId)) return;
        seen.add(mangaId);

        const img = link.find('img').first();
        const card = link.parent();
        const title =
          img.attr('alt')?.trim() ||
          card.find('h2, h3, a:not(:has(img))').first().text().trim() ||
          mangaId;
        const image = img.attr('src') || img.attr('data-src');
        const rating = card
          .find('span, p, div')
          .filter((__, el) => /^\d+(\.\d+)?$/.test($(el).text().trim()))
          .first()
          .text()
          .trim();

        const statusText = card
          .find('span')
          .filter((__, el) => /^(ongoing|completed|hiatus|dropped|new)$/i.test($(el).text().trim()))
          .first()
          .text()
          .trim();

        const chapterText = card
          .find('span, p, a')
          .filter((__, el) => /ch(apter)?\.?\s*\d+/i.test($(el).text().trim()))
          .first()
          .text()
          .trim();

        results.push({
          id: mangaId,
          title,
          image,
          status: this.determineMediaState(statusText || 'ongoing'),
          latestChapter: chapterText || undefined,
          rating: rating || undefined,
        });
      });

    const hasNextPage =
      $(`a[href*="page=${page + 1}"]`).length > 0 || results.length >= 12;

    return {
      currentPage: page,
      hasNextPage,
      results,
    };
  }

  async getSeries(page: number = 1): Promise<ISearch<IMangaResult>> {
    const data = await this.requestWithFallback<string>(`browse/comics?page=${page}`);
    return this.parseBrowseCards(data, page);
  }

  override search = async (query: string, page: number = 1): Promise<ISearch<IMangaResult>> => {
    const formattedQuery = encodeURIComponent(query.trim());
    const data = await this.requestWithFallback<string>(
      `browse/comics?q=${formattedQuery}&page=${page}`
    );
    return this.parseBrowseCards(data, page);
  };

  override fetchMangaInfo = async (mangaId: string): Promise<IMangaInfo & { source?: string }> => {
    const cleanId = this.extractSlug(mangaId);

    // 1. Try AsuraScans directly
    try {
      const data = await this.requestWithFallback<string>(`comics/${cleanId}`);
      if (data && !data.includes('Just a moment...')) {
        const $ = load(data);
        const title = $('h1').first().text().trim() || $('meta[property="og:title"]').attr('content')?.trim() || cleanId;
        const image =
          $('img[src*="cdn.asurascans.com/asura-images/covers/"]').first().attr('src') ||
          $('img[alt]').filter((_, el) => /cover/i.test($(el).attr('class') || '') || $(el).attr('alt')?.trim() === title).first().attr('src') ||
          $('meta[property="og:image"]').attr('content');
        const description =
          $('p').filter((_, el) => $(el).text().trim().length > 80).first().text().trim() ||
          $('meta[name="description"]').attr('content')?.trim();

        const chapters: IMangaChapter[] = [];
        const seenChap = new Set<string>();
        $('a[href*="/chapter/"]').each((_, el) => {
          const linkEl = $(el);
          const href = linkEl.attr('href') || '';
          const match = href.match(/\/chapter\/([^/?#]+)/);
          const num = match ? match[1] : '';
          const rawLabel = linkEl.text().replace(/\s+/g, ' ').trim();
          if (!num || seenChap.has(num) || /first\s+chapter|new\s+chapter/i.test(rawLabel)) return;
          seenChap.add(num);

          // Extract clean sub-parts without concatenation
          const leafParts = linkEl
            .find('span, p, h3')
            .map((__, node) => $(node).clone().children().remove().end().text().trim())
            .get()
            .filter(Boolean);
          const uniqueParts = [...new Set(leafParts)];
          const fullJoined = uniqueParts.length > 0 ? uniqueParts.join(' · ') : rawLabel;
          const dateMatch = fullJoined.match(/(\d+\s+(?:second|minute|hour|day|week|month|year)s?\s+ago|[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}|last\s+week|yesterday)/i);
          const releaseDate = dateMatch ? dateMatch[1] : undefined;
          let cleanTitle = releaseDate ? fullJoined.replace(releaseDate, '').replace(/[·\s]+$/g, '').trim() : fullJoined;
          if (!cleanTitle || cleanTitle === num) cleanTitle = `Chapter ${num}`;

          chapters.push({
            id: `${cleanId}/chapter/${num}`,
            title: cleanTitle,
            releaseDate,
          });
        });

        if (chapters.length > 0) {
          return {
            id: cleanId,
            title,
            image,
            status: MediaStatus.ONGOING,
            description,
            updatedOn: chapters[0]?.releaseDate,
            chapters,
            source: 'asurascans',
          };
        }
      }
    } catch {
      // Fall through to MangaDex public API fallback when Cloudflare 403 occurs
    }

    // 2. Fallback to MangaDex public API by title
    return this.fetchFromMangaDex(cleanId);
  };

  private async fetchFromMangaDex(slug: string): Promise<IMangaInfo & { source?: string }> {
    const searchTitle = this.slugToSearchTitle(slug);
    const mdSearch = await axios.get('https://api.mangadex.org/manga', {
      params: {
        title: searchTitle,
        limit: 5,
        'includes[]': ['cover_art', 'author', 'artist'],
        'order[relevance]': 'desc',
      },
    });

    const list = mdSearch.data?.data || [];
    if (list.length === 0) {
      throw new Error(`No series info found for "${searchTitle}"`);
    }

    const manga = list[0];
    const mdId: string = manga.id;
    const attrs = manga.attributes || {};
    const rels: MangaDexRelationship[] = manga.relationships || [];

    const titleObj = attrs.title || {};
    const title = titleObj.en || titleObj['ko-ro'] || titleObj['ja-ro'] || Object.values(titleObj)[0] || searchTitle;
    const descObj = attrs.description || {};
    const description = descObj.en || (Object.values(descObj)[0] as string) || 'No synopsis available.';

    const coverRel = rels.find((r) => r.type === 'cover_art');
    const coverFile = coverRel?.attributes?.fileName;
    const image = coverFile ? `https://uploads.mangadex.org/covers/${mdId}/${coverFile}.512.jpg` : undefined;

    const authors = rels
      .filter((r) => r.type === 'author')
      .map((r) => r.attributes?.name)
      .filter(Boolean);
    const artist = rels.find((r) => r.type === 'artist')?.attributes?.name;
    const genres = (attrs.tags || [])
      .map((t: any) => t.attributes?.name?.en)
      .filter(Boolean)
      .slice(0, 10);

    // Fetch English chapters
    const feedRes = await axios.get(`https://api.mangadex.org/manga/${mdId}/feed`, {
      params: {
        'translatedLanguage[]': ['en'],
        'order[chapter]': 'desc',
        limit: 100,
      },
    });

    const chapters: IMangaChapter[] = (feedRes.data?.data || []).map((ch: any) => {
      const cAttrs = ch.attributes || {};
      const chNum = cAttrs.chapter || '?';
      const chTitle = cAttrs.title ? `Chapter ${chNum} — ${cAttrs.title}` : `Chapter ${chNum}`;
      return {
        id: `md:${ch.id}`,
        title: chTitle,
        releaseDate: cAttrs.publishAt ? new Date(cAttrs.publishAt).toLocaleDateString() : undefined,
      };
    });

    return {
      id: slug,
      title,
      image,
      status: this.determineMediaState(attrs.status || 'ongoing'),
      description,
      authors: authors.length ? authors : ['Unknown'],
      artist: artist || authors[0] || 'Unknown',
      genres,
      updatedOn: attrs.updatedAt ? new Date(attrs.updatedAt).toLocaleDateString() : undefined,
      chapters,
      source: 'mangadex',
    };
  }

  override fetchChapterPages = async (chapterId: string): Promise<IMangaChapterPage[]> => {
    if (chapterId.startsWith('md:')) {
      const uuid = chapterId.slice(3);
      const res = await axios.get(`https://api.mangadex.org/at-home/server/${uuid}`);
      const base = res.data?.baseUrl;
      const hash = res.data?.chapter?.hash;
      const files: string[] = res.data?.chapter?.data || res.data?.chapter?.dataSaver || [];
      const mode = res.data?.chapter?.data?.length ? 'data' : 'data-saver';

      if (!base || !hash || files.length === 0) {
        throw new Error('No pages available for this chapter');
      }

      return files.map((file, idx) => ({
        page: idx + 1,
        img: `${base}/${mode}/${hash}/${file}`,
      }));
    }

    const cleanPath = chapterId.startsWith('comics/') ? chapterId : `comics/${chapterId}`;
    const data = await this.requestWithFallback<string>(cleanPath);
    if (!data || data.includes('Just a moment...')) {
      throw new Error('Chapter is protected by Cloudflare challenge');
    }

    const $ = load(data);
    const pages: IMangaChapterPage[] = [];
    $('img').each((_, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src') || '';
      if (src && /cdn\.asurascans\.com|chapter|page/i.test(src) && !/logo|avatar|icon|\/covers\//i.test(src)) {
        pages.push({ page: pages.length + 1, img: src });
      }
    });

    if (pages.length === 0) {
      throw new Error('No chapter images found');
    }
    return pages;
  };

  private determineMediaState(state: string): MediaStatus {
    switch (state.toLowerCase().trim()) {
      case 'completed':
        return MediaStatus.COMPLETED;
      case 'ongoing':
        return MediaStatus.ONGOING;
      case 'dropped':
      case 'cancelled':
        return MediaStatus.CANCELLED;
      default:
        return MediaStatus.UNKNOWN;
    }
  }
}

export default AsuraScans;
