import React, { useState, useEffect } from 'react';
import { History, Heart, Loader2, Bookmark, ArrowUpDown } from 'lucide-react';
import MangaCard from './MangaCard';
import { api } from '../api';

const LibraryView = ({ bookmarks, history, navigate, user }) => {
    const [bookmarkedManga, setBookmarkedManga] = useState([]);
    const [historyManga, setHistoryManga] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sortBy, setSortBy] = useState('recent'); // 'recent', 'title', 'oldest'

    useEffect(() => {
        const loadProfileData = async () => {
            setLoading(true);
            try {
                // 1. Fetch Bookmarks - Use batch endpoint for performance
                if (bookmarks.length > 0) {
                    const results = await api.getBatch(bookmarks);
                    setBookmarkedManga(results.filter(m => m !== null));
                } else {
                    setBookmarkedManga([]);
                }

                // 2. Fetch History - Use batch endpoint for performance
                if (history.length > 0) {
                    const uniqueHistory = [...new Map(history.map(item => [item.id, item])).values()]
                        .sort((a, b) => b.timestamp - a.timestamp)
                        .slice(0, 6);

                    const historyIds = uniqueHistory.map(h => h.id);
                    const historyResults = await api.getBatch(historyIds);

                    const mergedHistory = uniqueHistory.map(h => {
                        const m = historyResults.find(r => r && r.id === h.id);
                        if (!m) return null;
                        return { ...m, lastChapter: h.chapter };
                    }).filter(m => m !== null);

                    setHistoryManga(mergedHistory);
                } else {
                    setHistoryManga([]);
                }
            } catch (error) {
                console.error("Failed to load library data:", error);
            } finally {
                setLoading(false);
            }
        };
        loadProfileData();
    }, [bookmarks.join(','), history.map(h => h.id).join(',')]);

    // Client-side sorting
    const sortedBookmarks = [...bookmarkedManga].sort((a, b) => {
        switch (sortBy) {
            case 'recent':
                return bookmarks.indexOf(b.id) - bookmarks.indexOf(a.id);
            case 'oldest':
                return bookmarks.indexOf(a.id) - bookmarks.indexOf(b.id);
            case 'title':
                return (a.title || '').localeCompare(b.title || '');
            default:
                return 0;
        }
    });

    if (!user) {
        return (
            <div className="animate-fade-in flex flex-col items-center justify-center min-h-[60vh] px-4">
                <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-gray-100 dark:border-zinc-800 w-full max-w-md text-center">
                    <div className="w-20 h-20 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Bookmark className="w-10 h-10 text-orange-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Library Locked</h2>
                    <p className="text-gray-500 dark:text-gray-400 mb-8">Please log in to save manga, track your reading history, and sync across devices.</p>
                    <button
                        onClick={() => navigate('profile')}
                        className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl transition-all shadow-md active:scale-95 flex items-center justify-center"
                    >
                        Go to Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="animate-fade-in max-w-7xl mx-auto px-4 py-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">My Library</h1>

            <div className="grid gap-12">
                {historyManga.length > 0 && (
                    <section>
                        <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2 mb-6">
                            <History className="w-5 h-5 text-blue-500" /> Continue Reading
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-x-4 sm:gap-y-8">
                            {historyManga.map(m => (
                                <MangaCard key={m.id} manga={m} onClick={() => navigate('reader', { manga: m, chapter: m.lastChapter })} isBookmarked={bookmarks.includes(m.id)} />
                            ))}
                        </div>
                    </section>
                )}

                <section>
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                            <Heart className="w-5 h-5 text-red-500" /> Saved Manga ({bookmarkedManga.length})
                        </h2>

                        {/* Sort Dropdown */}
                        {bookmarkedManga.length > 0 && (
                            <div className="flex items-center gap-2">
                                <ArrowUpDown className="w-4 h-4 text-gray-500" />
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/50 cursor-pointer"
                                >
                                    <option value="recent">Most Recent</option>
                                    <option value="oldest">Oldest First</option>
                                    <option value="title">Title (A-Z)</option>
                                </select>
                            </div>
                        )}
                    </div>

                    {loading ? (
                        <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>
                    ) : sortedBookmarks.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-x-4 sm:gap-y-8">
                            {sortedBookmarks.map(m => (
                                <MangaCard key={m.id} manga={m} onClick={() => navigate('detail', m)} isBookmarked={true} />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-12 bg-gray-50 dark:bg-zinc-900 rounded-xl border border-dashed border-gray-300 dark:border-zinc-700">
                            <Bookmark className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                            <p className="text-gray-500">No bookmarks yet. Go explore!</p>
                            <button onClick={() => navigate('browse')} className="mt-4 px-6 py-2 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-full text-sm font-bold shadow-sm hover:text-orange-500 transition-colors">Browse Manga</button>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
};

export default LibraryView;
