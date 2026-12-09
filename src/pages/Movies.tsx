
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { discoverMovies, Media } from '@/utils/api';
import MediaGrid from '@/components/MediaGrid';
import FilterDropdown, { FilterOption } from '@/components/FilterDropdown';
import { LANG_LABELS } from '@/utils/providers';
import { SlidersHorizontal } from 'lucide-react';

// -- Filter Data -------------------------------------------------------------

const GENRES: FilterOption[] = [
  { label: 'All', value: '' },
  { label: 'Action', value: '28' },
  { label: 'Adventure', value: '12' },
  { label: 'Animation', value: '16' },
  { label: 'Comedy', value: '35' },
  { label: 'Crime', value: '80' },
  { label: 'Documentary', value: '99' },
  { label: 'Drama', value: '18' },
  { label: 'Family', value: '10751' },
  { label: 'Fantasy', value: '14' },
  { label: 'History', value: '36' },
  { label: 'Horror', value: '27' },
  { label: 'Music', value: '10402' },
  { label: 'Mystery', value: '9648' },
  { label: 'Romance', value: '10749' },
  { label: 'Sci-Fi', value: '878' },
  { label: 'Thriller', value: '53' },
  { label: 'War', value: '10752' },
  { label: 'Western', value: '37' },
];

const COUNTRIES: FilterOption[] = [
  { label: 'All', value: '' },
  { label: 'United States', value: 'US' },
  { label: 'United Kingdom', value: 'GB' },
  { label: 'Korea', value: 'KR' },
  { label: 'Japan', value: 'JP' },
  { label: 'Bangladesh', value: 'BD' },
  { label: 'China', value: 'CN' },
  { label: 'Egypt', value: 'EG' },
  { label: 'France', value: 'FR' },
  { label: 'Germany', value: 'DE' },
  { label: 'India', value: 'IN' },
  { label: 'Indonesia', value: 'ID' },
  { label: 'Iraq', value: 'IQ' },
  { label: 'Italy', value: 'IT' },
  { label: 'Ivory Coast', value: 'CI' },
  { label: 'Kenya', value: 'KE' },
  { label: 'Lebanon', value: 'LB' },
  { label: 'Malaysia', value: 'MY' },
  { label: 'Mexico', value: 'MX' },
  { label: 'Morocco', value: 'MA' },
  { label: 'Nigeria', value: 'NG' },
  { label: 'Pakistan', value: 'PK' },
  { label: 'Philippines', value: 'PH' },
  { label: 'Russia', value: 'RU' },
  { label: 'Saudi Arabia', value: 'SA' },
  { label: 'South Africa', value: 'ZA' },
  { label: 'Spain', value: 'ES' },
  { label: 'Syria', value: 'SY' },
  { label: 'Thailand', value: 'TH' },
  { label: 'Turkey', value: 'TR' },
];

interface YearOption { label: string; from: string; to: string; }
const YEARS: YearOption[] = [
  { label: 'All', from: '', to: '' },
  { label: '2026', from: '2026-01-01', to: '2026-12-31' },
  { label: '2025', from: '2025-01-01', to: '2025-12-31' },
  { label: '2024', from: '2024-01-01', to: '2024-12-31' },
  { label: '2023', from: '2023-01-01', to: '2023-12-31' },
  { label: '2022', from: '2022-01-01', to: '2022-12-31' },
  { label: '2021', from: '2021-01-01', to: '2021-12-31' },
  { label: '2020', from: '2020-01-01', to: '2020-12-31' },
  { label: '2010s', from: '2010-01-01', to: '2019-12-31' },
  { label: '2000s', from: '2000-01-01', to: '2009-12-31' },
  { label: '1990s', from: '1990-01-01', to: '1999-12-31' },
  { label: '1980s', from: '1980-01-01', to: '1989-12-31' },
  { label: 'Before 1980', from: '1800-01-01', to: '1979-12-31' },
];
const YEAR_OPTIONS: FilterOption[] = YEARS.map(y => ({ label: y.label, value: y.label }));

// Derived from provider-supported languages — stays in sync automatically.
const LANGUAGES: FilterOption[] = [
  { label: 'All', value: '' },
  ...Object.entries(LANG_LABELS)
    .sort(([, a], [, b]) => a.localeCompare(b))
    .map(([code, label]) => ({ label, value: code })),
];

const SORT_OPTIONS: FilterOption[] = [
  { label: 'Popularity', value: 'popularity.desc' },
  { label: 'Latest', value: 'primary_release_date.desc' },
  { label: 'Top Rated', value: 'vote_average.desc' },
  { label: 'Revenue', value: 'revenue.desc' },
];

// -- Page --------------------------------------------------------------------

const Movies: React.FC = () => {
  const [results, setResults] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [genre, setGenre] = useState('');
  const [country, setCountry] = useState('');
  const [yearLabel, setYearLabel] = useState('All');
  const [language, setLanguage] = useState('');
  const [sortBy, setSortBy] = useState('popularity.desc');

  const selectedYear = YEARS.find(y => y.label === yearLabel) ?? YEARS[0];

  const fetchResults = useCallback(async (pg: number) => {
    setLoading(true);
    try {
      const data = await discoverMovies({
        genre: genre || undefined,
        country: country || undefined,
        yearFrom: selectedYear.from || undefined,
        yearTo: selectedYear.to || undefined,
        language: language || undefined,
        sortBy,
        page: pg,
      });
      setResults(data.results.map((m: Media) => ({ ...m, media_type: 'movie' as const })));
      setTotalPages(Math.min(data.total_pages, 20));
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [genre, country, yearLabel, language, sortBy]);

  useEffect(() => {
    setPage(1);
    fetchResults(1);
  }, [genre, country, yearLabel, language, sortBy]);

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    fetchResults(page);
  }, [page]);

  const pageNums: number[] = [];
  const winStart = Math.max(1, Math.min(page - 2, totalPages - 4));
  const winEnd = Math.min(totalPages, winStart + 4);
  for (let i = winStart; i <= winEnd; i++) pageNums.push(i);

  const activeCount = [genre, country, yearLabel !== 'All' ? yearLabel : '', language].filter(Boolean).length;

  return (
    <div className="min-h-screen">
      <div className="pt-20 pb-16 max-w-[1600px] mx-auto px-4 sm:px-8">

        <div className="mb-7">
          <h1 className="text-3xl md:text-4xl font-bold">Movies</h1>
          <p className="text-white/40 mt-1 text-sm">Discover and watch your favourite films</p>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center gap-2 flex-wrap mb-8">
          <div className="flex items-center gap-1.5 text-white/35 mr-1 shrink-0">
            <SlidersHorizontal size={14} />
            <span className="text-[11px] font-semibold uppercase tracking-widest">Filters</span>
            {activeCount > 0 && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: 'rgba(168,85,247,0.25)', color: '#c084fc' }}
              >
                {activeCount}
              </span>
            )}
          </div>

          <FilterDropdown label="Genre" options={GENRES} selected={genre} onSelect={setGenre} />
          <FilterDropdown label="Country" options={COUNTRIES} selected={country} onSelect={setCountry} />
          <FilterDropdown
            label="Year"
            options={YEAR_OPTIONS}
            selected={yearLabel !== 'All' ? yearLabel : ''}
            onSelect={v => setYearLabel(v || 'All')}
          />
          <FilterDropdown label="Language" options={LANGUAGES} selected={language} onSelect={setLanguage} />

          <div className="w-px h-5 bg-white/10 mx-1 shrink-0" />

          <FilterDropdown
            label="Sort By"
            options={SORT_OPTIONS}
            selected={sortBy}
            onSelect={v => setSortBy(v || 'popularity.desc')}
            emptyValue="popularity.desc"
          />
        </div>

        <MediaGrid title="" medias={results} isLoading={loading} />

        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-center gap-1.5 mt-10">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="px-3 py-2 rounded-lg text-sm text-white/50 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >Prev</button>
            {pageNums.map(n => (
              <button
                key={n}
                onClick={() => setPage(n)}
                className={`w-9 h-9 rounded-lg text-sm font-medium transition-all ${n === page ? 'text-white font-bold' : 'text-white/60 hover:text-white'}`}
                style={{ background: n === page ? 'linear-gradient(135deg,#7c3aed,#a855f7)' : 'rgba(255,255,255,0.06)' }}
              >{n}</button>
            ))}
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              className="px-3 py-2 rounded-lg text-sm text-white/50 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >Next</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Movies;
