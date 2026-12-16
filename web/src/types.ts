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
