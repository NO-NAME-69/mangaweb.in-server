import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Filter, Search, ChevronDown, Check, X, Loader2 } from 'lucide-react';
import MangaCard from '../components/MangaCard';
import { api } from '../api';

const Browse = ({ navigate, bookmarks, searchQuery, setSearchQuery, searchTrigger }) => {
    const getStoredState = (key, initialValue) => {
        try {
            const stored = sessionStorage.getItem(key);
            return stored ? JSON.parse(stored) : initialValue;
        } catch (e) { return initialValue; }
    };

    const [browseData, setBrowseData] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isFetchingMore, setIsFetchingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [browseFilters, setBrowseFilters] = useState(() => {
        const saved = getStoredState('mw_browse_filters', { genre: [], status: '', sort: 'views' });
        if (typeof saved.genre === 'string') saved.genre = saved.genre ? [saved.genre] : [];
        return saved;
    });
    const [isGenreMenuOpen, setIsGenreMenuOpen] = useState(false);
    const [availableGenres, setAvailableGenres] = useState([]);
    const [genreSearch, setGenreSearch] = useState('');

    // Fetch Genres on Mount
    useEffect(() => {
        const loadGenres = async () => {
            const genres = await api.getGenres();
            if (genres && genres.length > 0) {
                setAvailableGenres(genres);
            }
        };
        loadGenres();
    }, []);

    // Save state on change
    useEffect(() => {
        sessionStorage.setItem('mw_browse_filters', JSON.stringify(browseFilters));
    }, [browseFilters]);

    // Search when trigger changes (from Navbar) or on mount
    useEffect(() => {
        performSearch(searchQuery, browseFilters);
    }, [searchTrigger]);

    const performSearch = async (query = searchQuery, filters = browseFilters, isLoadMore = false) => {
        if (!isLoadMore) {
            setIsLoading(true);
            setPage(1);
            setHasMore(true);
        } else {
            setIsFetchingMore(true);
        }

        const currentPage = isLoadMore ? page + 1 : 1;
        const activeFilters = { ...filters, page: currentPage, limit: 24 };

        if (Array.isArray(activeFilters.genre) && activeFilters.genre.length > 0) {
            activeFilters.genre = activeFilters.genre.join(',');
        } else {
            delete activeFilters.genre;
        }
        if (!activeFilters.status || activeFilters.status === 'all') delete activeFilters.status;
        if (!activeFilters.sort) activeFilters.sort = 'views';

        const results = await api.search(query, activeFilters);

        if (results.length < 24) {
            setHasMore(false);
        }

        if (isLoadMore) {
            setBrowseData(prev => {
                const existingIds = new Set(prev.map(m => m.id));
                const newItems = results.filter(m => !existingIds.has(m.id));
                return [...prev, ...newItems];
            });
            setPage(currentPage);
        } else {
            setBrowseData(results);
            window.scrollTo(0, 0); // Reset scroll on fresh search
        }

        setIsLoading(false);
        setIsFetchingMore(false);
    };

    const observer = useRef();
    const lastElementRef = useCallback(node => {
        if (isLoading || isFetchingMore) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                performSearch(searchQuery, browseFilters, true);
            }
        });
        if (node) observer.current.observe(node);
    }, [isLoading, isFetchingMore, hasMore, searchQuery, browseFilters, page]);

    const handleFilterChange = (key, value) => {
        const newFilters = { ...browseFilters, [key]: value };
        setBrowseFilters(newFilters);
        performSearch(searchQuery, newFilters);
    };

    const toggleGenre = (genre) => {
        setBrowseFilters(prev => {
            const currentGenres = prev.genre || [];
            const newGenres = currentGenres.includes(genre) ? currentGenres.filter(g => g !== genre) : [...currentGenres, genre];
            const newFilters = { ...prev, genre: newGenres };
            performSearch(searchQuery, newFilters);
            return newFilters;
        });
    };

    const filteredGenres = availableGenres.filter(g => g.toLowerCase().includes(genreSearch.toLowerCase()));

    return (
        <div className="animate-fade-in max-w-7xl mx-auto px-4 py-6">
            <div className="mb-8 bg-gray-50 dark:bg-zinc-800/50 p-6 rounded-2xl border border-gray-100 dark:border-zinc-800" onClick={() => isGenreMenuOpen && setIsGenreMenuOpen(false)}>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">Browse Collection</h1>

                <div className="flex flex-col gap-4">
                    <div className="flex gap-4">
                        <input
                            type="text"
                            placeholder="Search titles..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && performSearch(searchQuery, browseFilters)}
                            className="flex-1 px-4 py-3 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none dark:text-white transition-all"
                        />
                        <button onClick={() => performSearch(searchQuery, browseFilters)} className="px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-lg transition-colors shadow-sm">Search</button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                        <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-sm font-medium mr-2">
                            <Filter className="w-4 h-4" /> Filters:
                        </div>

                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                                onClick={() => setIsGenreMenuOpen(!isGenreMenuOpen)}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-colors ${browseFilters.genre.length > 0
                                    ? 'bg-orange-50 dark:bg-zinc-800 border-orange-200 dark:border-orange-900/30 text-orange-700 dark:text-orange-400'
                                    : 'bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-200'
                                    }`}
                            >
                                {browseFilters.genre.length === 0 ? 'All Genres' : `${browseFilters.genre.length} Selected`}
                                <ChevronDown className={`w-4 h-4 transition-transform ${isGenreMenuOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {isGenreMenuOpen && (
                                <div className="absolute top-full left-0 mt-2 w-64 max-h-80 overflow-hidden bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-xl shadow-xl z-20 flex flex-col">
                                    <div className="p-2 border-b border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-900">
                                        <div className="relative">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <input
                                                type="text"
                                                placeholder="Find genre..."
                                                value={genreSearch}
                                                onChange={(e) => setGenreSearch(e.target.value)}
                                                className="w-full pl-9 pr-3 py-1.5 text-sm bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 dark:text-white"
                                                autoFocus
                                            />
                                        </div>
                                    </div>
                                    <div className="overflow-y-auto p-2 grid grid-cols-1 gap-1 flex-1">
                                        {filteredGenres.length > 0 ? filteredGenres.map(g => (
                                            <label key={g} className="flex items-center gap-3 px-2 py-2 rounded hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer group">
                                                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${browseFilters.genre.includes(g)
                                                    ? 'bg-orange-600 border-orange-600'
                                                    : 'border-gray-300 dark:border-zinc-600 group-hover:border-orange-400'
                                                    }`}>
                                                    {browseFilters.genre.includes(g) && <Check className="w-3 h-3 text-white" />}
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    className="hidden"
                                                    checked={browseFilters.genre.includes(g)}
                                                    onChange={() => toggleGenre(g)}
                                                />
                                                <span className="text-sm text-gray-700 dark:text-gray-200">{g}</span>
                                            </label>
                                        )) : <div className="p-3 text-sm text-gray-400 text-center">No genres found</div>}
                                    </div>
                                    {browseFilters.genre.length > 0 && (
                                        <div className="p-2 border-t border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-900 text-center">
                                            <button
                                                onClick={() => {
                                                    setBrowseFilters(prev => ({ ...prev, genre: [] }));
                                                    performSearch(searchQuery, { ...browseFilters, genre: [] });
                                                }}
                                                className="text-xs font-medium text-red-500 hover:text-red-600"
                                            >
                                                Clear Selected ({browseFilters.genre.length})
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <select
                            value={browseFilters.status}
                            onChange={(e) => handleFilterChange('status', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/50 cursor-pointer"
                        >
                            <option value="">All Status</option>
                            <option value="ongoing">Ongoing</option>
                            <option value="completed">Completed</option>
                        </select>

                        <select
                            value={browseFilters.sort}
                            onChange={(e) => handleFilterChange('sort', e.target.value)}
                            className="px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/50 cursor-pointer"
                        >
                            <option value="views">Most Popular</option>
                            <option value="updated">Latest Updates</option>
                            <option value="az">A-Z</option>
                            <option value="rating">Top Rated</option>
                        </select>

                        {(browseFilters.genre.length > 0 || browseFilters.status || browseFilters.sort !== 'views') && (
                            <button
                                onClick={() => {
                                    const reset = { genre: [], status: '', sort: 'views' };
                                    setBrowseFilters(reset);
                                    performSearch(searchQuery, reset);
                                }}
                                className="ml-auto text-xs font-medium text-red-500 hover:text-red-600 px-3 py-2"
                            >
                                Reset Filters
                            </button>
                        )}
                    </div>

                    {browseFilters.genre.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                            {browseFilters.genre.map(g => (
                                <span key={g} className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 text-xs font-medium rounded-md border border-orange-200 dark:border-orange-800">
                                    {g}
                                    <button onClick={() => toggleGenre(g)} className="hover:bg-orange-200 dark:hover:bg-orange-800 rounded-full p-0.5"><X className="w-3 h-3" /></button>
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {isLoading ? <div className="flex justify-center py-20"><Loader2 className="w-10 h-10 animate-spin text-orange-500" /></div> :
                browseData.length > 0 ? (
                    <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-x-6 sm:gap-y-10">
                            {browseData.map(m => <MangaCard key={m.id} manga={m} onClick={() => navigate('detail', m)} isBookmarked={bookmarks.includes(m.id)} />)}
                        </div>

                        {/* Invisible trigger div at the end of the collection */}
                        <div ref={lastElementRef} className="h-10 w-full" />

                        {isFetchingMore && <div className="flex justify-center py-6"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>}
                        {!hasMore && browseData.length > 0 && <div className="text-center py-8 text-gray-500 text-sm">You have reached the end of the collection.</div>}
                    </>
                ) : <div className="text-center py-20 text-gray-500 dark:text-gray-400"><Search className="w-12 h-12 mx-auto opacity-20 mb-4" /><p className="text-lg">No manga found.</p></div>
            }
        </div>
    );
}

export default Browse;
