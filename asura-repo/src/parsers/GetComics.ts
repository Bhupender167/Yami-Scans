import axios from 'axios';
import { load } from 'cheerio';

export interface IComicCard {
  title: string;
  url: string;
  coverPage?: string;
  category?: string;
  year?: string;
  size?: string;
  excerpt?: string;
}

export interface IComicDetail {
  title: string;
  url: string;
  coverPage?: string;
  description: string;
  information: Record<string, string>;
  downloadLinks: { label: string; url: string }[];
}

export interface IComicsPageResult {
  category: string;
  currentPage: number;
  hasNextPage: boolean;
  results: IComicCard[];
}

const CATEGORY_URLS: Record<string, string> = {
  latest: 'https://getcomics.org/page',
  dc: 'https://getcomics.org/cat/dc/page',
  'dc-week': 'https://getcomics.org/tag/dc-week/page',
  vertigo: 'https://getcomics.org/tag/vertigo/page',
  wildstorm: 'https://getcomics.org/tag/wildstorm/page',
  marvel: 'https://getcomics.org/cat/marvel/page',
  image: 'https://getcomics.org/tag/image-comics/page',
  'dark-horse': 'https://getcomics.org/tag/dark-horse/page',
  idw: 'https://getcomics.org/tag/idw/page',
  boom: 'https://getcomics.org/tag/boom-studios/page',
  '2000ad': 'https://getcomics.org/tag/2000ad/page',
  archie: 'https://getcomics.org/tag/archie/page',
  aftershock: 'https://getcomics.org/tag/aftershock-comics/page',
  valiant: 'https://getcomics.org/tag/valiant/page',
  dynamite: 'https://getcomics.org/tag/dynamite-entertainment/page',
  europe: 'https://getcomics.org/tag/europe-comics/page',
};

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  Referer: 'https://getcomics.org/',
};

const GOODPROXY_PREFIX = 'https://goodproxy.goodproxy.workers.dev/fetch?url=';

export class GetComicsParser {
  private async fetchWithFallback(url: string): Promise<string> {
    try {
      const res = await axios.get<string>(url, { headers: HEADERS, timeout: 15000 });
      if (res.data && !String(res.data).includes('Just a moment...')) {
        return res.data;
      }
      throw new Error('Blocked by challenge');
    } catch (err: any) {
      const status = err?.response?.status;
      if (!status || status === 403 || status === 429 || err.message === 'Blocked by challenge') {
        const proxied = `${GOODPROXY_PREFIX}${encodeURIComponent(url)}`;
        const proxyRes = await axios.get<string>(proxied, { timeout: 20000 });
        return proxyRes.data;
      }
      throw err;
    }
  }

  private async fetchViaWpJson(
    category: string,
    page: number,
    query?: string
  ): Promise<IComicsPageResult> {
    const params: Record<string, any> = {
      per_page: 20,
      page,
      _embed: 1,
    };
    if (query?.trim()) params.search = query.trim();

    const apiUrl = 'https://getcomics.org/wp-json/wp/v2/posts';
    let posts: any[] = [];
    try {
      const res = await axios.get<any[]>(apiUrl, { params, headers: HEADERS, timeout: 15000 });
      posts = res.data || [];
    } catch {
      const qs = new URLSearchParams(
        Object.entries(params).map(([k, v]) => [k, String(v)])
      ).toString();
      const proxied = `${GOODPROXY_PREFIX}${encodeURIComponent(`${apiUrl}?${qs}`)}`;
      const proxyRes = await axios.get<any[]>(proxied, { timeout: 20000 });
      posts = proxyRes.data || [];
    }

    const results: IComicCard[] = [];
    for (const post of posts) {
      const $content = load(post.content?.rendered || '');
      const coverPage =
        post._embedded?.['wp:featuredmedia']?.[0]?.source_url ||
        $content('img').first().attr('src');
      const title = load(post.title?.rendered || '').text().trim();
      const postUrl = post.link;
      if (!title || !postUrl || !coverPage) continue;

      const text = $content.text().replace(/\s+/g, ' ');
      const yearMatch = text.match(/Year\s*:\s*(\d{4})/i);
      const sizeMatch = text.match(/Size\s*:\s*([\d.]+\s*(?:MB|GB|KB))/i);

      results.push({
        title,
        url: postUrl,
        coverPage,
        category: category !== 'latest' ? category.toUpperCase() : undefined,
        year: yearMatch?.[1],
        size: sizeMatch?.[1],
      });
    }

    return {
      category: query?.trim() ? 'search' : category,
      currentPage: page,
      hasNextPage: posts.length >= 20,
      results,
    };
  }

  async fetchComics(
    category: string = 'latest',
    page: number = 1,
    query?: string
  ): Promise<IComicsPageResult> {
    const cleanPage = Math.max(1, page);
    const trimmedQuery = query?.trim();
    const base = CATEGORY_URLS[category] || CATEGORY_URLS.latest;
    const url = trimmedQuery
      ? `https://getcomics.org/page/${cleanPage}?s=${encodeURIComponent(trimmedQuery)}`
      : `${base}/${cleanPage}`;

    let html = '';
    try {
      html = await this.fetchWithFallback(url);
    } catch {
      return this.fetchViaWpJson(category, cleanPage, trimmedQuery);
    }

    const $ = load(html);
    const results: IComicCard[] = [];
    const seenUrls = new Set<string>();
    $('article').each((_, el) => {
      const card = $(el);
      const titleLink = card.find('h1.post-title a, h2.post-title a, h1 a').first();
      const title = titleLink.text().trim();
      const postUrl = titleLink.attr('href') || card.find('.post-header-image a').attr('href') || '';
      const imgEl = card.find('.post-header-image img, img').first();
      const coverPage =
        imgEl.attr('src') ||
        imgEl.attr('data-src') ||
        imgEl.attr('data-lazy-src') ||
        imgEl.attr('srcset')?.split(' ')[0];
      const categoryLabel = card.find('.post-category').first().text().trim();

      if (!title || !postUrl || !coverPage || seenUrls.has(postUrl) || /^news$/i.test(categoryLabel)) return;
      seenUrls.add(postUrl);

      const infoText = card.find('.post-info').text().replace(/\s+/g, ' ').trim();
      const yearMatch = infoText.match(/Year\s*:\s*(\d{4})/i);
      const sizeMatch = infoText.match(/Size\s*:\s*([\d.]+\s*(?:MB|GB|KB))/i);

      const excerptRaw = card.find('.post-info p').last().text().replace(/\s+/g, ' ').trim();
      const excerpt =
        excerptRaw && !/Year\s*:|Size\s*:/i.test(excerptRaw)
          ? excerptRaw.slice(0, 160)
          : undefined;

      if (title && postUrl) {
        results.push({
          title,
          url: postUrl,
          coverPage,
          category: categoryLabel || undefined,
          year: yearMatch?.[1],
          size: sizeMatch?.[1],
          excerpt,
        });
      }
    });

    const hasNextPage =
      $(`a[href*="/page/${cleanPage + 1}"]`).length > 0 ||
      $('.pagination .next, a.next.page-numbers').length > 0 ||
      results.length >= 16;

    return {
      category: trimmedQuery ? 'search' : category,
      currentPage: cleanPage,
      hasNextPage,
      results,
    };
  }

  async fetchComicDetail(postUrl: string): Promise<IComicDetail> {
    if (!postUrl || !/^https:\/\/getcomics\.org\//i.test(postUrl)) {
      throw new Error('Invalid comic detail URL');
    }

    const html = await this.fetchWithFallback(postUrl);
    const $ = load(html);

    const title = $('.post-info h1, h1.post-title, h1').first().text().trim();
    const coverPage =
      $('.post-header-image img, .post-image img, .post-contents img').first().attr('src') ||
      $('meta[property="og:image"]').attr('content');

    const paragraphs = $('.post-contents p')
      .map((_, el) => $(el).text().replace(/\s+/g, ' ').trim())
      .get()
      .filter((t) => t.length > 0);

    const description =
      paragraphs.find((p) => p.length > 80 && !/Language\s*:|Image Format\s*:/i.test(p)) ||
      paragraphs[0] ||
      'No description available.';

    const information: Record<string, string> = {};
    const metaLine = paragraphs.find((p) => /Language\s*:|Size\s*:|Year\s*:/i.test(p)) || '';
    const langMatch = metaLine.match(/Language\s*:\s*([^|]+)/i);
    const fmtMatch = metaLine.match(/Image Format\s*:\s*([^|]+)/i);
    const yearMatch = metaLine.match(/Year\s*:\s*([^|]+)/i);
    const sizeMatch = metaLine.match(/Size\s*:\s*([^|]+)/i);
    if (langMatch) information.Language = langMatch[1].trim();
    if (fmtMatch) information.Format = fmtMatch[1].trim();
    if (yearMatch) information.Year = yearMatch[1].trim();
    if (sizeMatch) information.Size = sizeMatch[1].trim();

    const downloadLinks: { label: string; url: string }[] = [];
    const seen = new Set<string>();
    $('.aio-pulse a').each((_, el) => {
      const href = $(el).attr('href')?.trim() || '';
      const label = ($(el).attr('title') || $(el).text() || 'Download').trim();
      if (href && /^https?:\/\//i.test(href) && !seen.has(href)) {
        seen.add(href);
        downloadLinks.push({ label, url: href });
      }
    });

    return {
      title,
      url: postUrl,
      coverPage,
      description,
      information,
      downloadLinks,
    };
  }
}
