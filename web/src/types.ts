export interface IMangaChapter {
  id: string;
  title: string;
  releaseDate?: string;
}

export interface IMangaResult {
  id: string;
  title: string;
  image?: string;
  status?: string;
  latestChapter?: string;
  rating?: string;
  chapters?: IMangaChapter[];
}

export interface IMangaInfo {
  id: string;
  title: string;
  image?: string;
  status?: string;
  rating?: string;
  description?: string;
  authors?: string[];
  artist?: string;
  genres?: string[];
  updatedOn?: string;
  chapters?: IMangaChapter[];
  recommendations?: IMangaResult[];
  source?: string;
}

export interface IMangaChapterPage {
  page: number;
  img: string;
}

export interface ISearchResponse {
  currentPage: number;
  hasNextPage: boolean;
  results: IMangaResult[];
}

export interface BookmarkItem {
  id: string;
  title: string;
  image?: string;
  status?: string;
  addedAt: number;
}

export interface HistoryItem {
  seriesId: string;
  seriesTitle: string;
  seriesImage?: string;
  chapterId: string;
  chapterTitle: string;
  updatedAt: number;
}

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

export interface IComicsResponse {
  category: string;
  currentPage: number;
  hasNextPage: boolean;
  results: IComicCard[];
}
