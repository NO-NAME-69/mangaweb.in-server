import React, { useState, useEffect } from 'react';
import { Heart, ArrowDown, ArrowUp, Star, StarHalf, Eye } from 'lucide-react';
import { getThumbnailUrl, api } from '../api';
import CommentSection from '../components/CommentSection';

const Detail = ({ activeManga, navigate, bookmarks, toggleBookmark, user }) => {
    const [chaptersDesc, setChaptersDesc] = useState(true);
    const [userRating, setUserRating] = useState(activeManga?.user_rating || 0);
    const [avgRating, setAvgRating] = useState(activeManga?.rating || 0);

    // Sync state when activeManga changes (e.g. from getting full data with auth token)
    useEffect(() => {
        setUserRating(activeManga?.user_rating || 0);
        setAvgRating(activeManga?.rating || 0);
    }, [activeManga]);

    const handleRate = async (rate) => {
        if (!user) return alert("Please login to rate this manga.");
        const prevUserRating = userRating;
        const prevAvgRating = avgRating;

        setUserRating(rate);
        try {
            const result = await api.rateManga(activeManga.id, rate);
            if (result && result.rating) {
                setAvgRating(result.rating);
            }
        } catch (e) {
            console.error("Failed to rate", e);
            alert(e.message || "Failed to rate");
            setUserRating(prevUserRating); // Revert
            setAvgRating(prevAvgRating);
        }
    };

    if (!activeManga) return <div className="text-center py-20 text-white">Loading details...</div>;

    const isBookmarked = bookmarks.includes(activeManga.id);
    let chapters = activeManga.chapters || [];
    if (chaptersDesc) chapters = [...chapters].sort((a, b) => b.chapter_number - a.chapter_number);
    else chapters = [...chapters].sort((a, b) => a.chapter_number - b.chapter_number);

    return (
        <div className="animate-fade-in pb-20">
            <div className="relative">
                <div className="h-[250px] w-full overflow-hidden">
                    <img src={getThumbnailUrl(activeManga)} className="w-full h-full object-cover blur-md opacity-30" />
                    <div className="absolute inset-0 bg-gradient-to-t from-gray-50 dark:from-zinc-950 to-transparent" />
                </div>
                <div className="max-w-7xl mx-auto px-4 -mt-32 relative z-10 flex flex-col md:flex-row gap-8">
                    <div className="w-48 md:w-56 shrink-0 md:self-start mx-auto md:mx-0 shadow-2xl rounded-lg overflow-hidden border-4 border-white dark:border-zinc-800 aspect-[2/3] bg-zinc-200 dark:bg-zinc-800">
                        <img src={getThumbnailUrl(activeManga)} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 text-center md:text-left pt-4 md:pt-12">
                        <div className="flex flex-col-reverse md:flex-row justify-between items-center md:items-start gap-4 md:gap-0">
                            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white text-center md:text-left">{activeManga.title}</h1>

                            {/* Stats Block */}
                            <div className="flex flex-col items-center md:items-end gap-1">
                                <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400 text-sm font-medium">
                                    <Eye className="w-4 h-4" /> {activeManga.views || 0} views
                                </div>
                                <div className="flex flex-col items-end">
                                    <div className="flex items-center gap-0.5" title="Your Rating">
                                        {[1, 2, 3, 4, 5].map(star => {
                                            const ratingValue = userRating || Number(avgRating) || 0;
                                            const isFull = ratingValue >= star;
                                            const isHalf = !isFull && ratingValue >= star - 0.5;

                                            return (
                                                <button
                                                    key={star}
                                                    onClick={() => handleRate(star)}
                                                    className="focus:outline-none transition-transform hover:scale-110 group p-0.5 relative"
                                                >
                                                    {isHalf ? (
                                                        <div className="relative w-3 h-3 md:w-4 md:h-4">
                                                            {/* Background empty star for the other half */}
                                                            <Star className="absolute inset-0 w-full h-full text-gray-300 dark:text-gray-700" />
                                                            {/* Foreground half star */}
                                                            <StarHalf className="absolute inset-0 w-full h-full fill-orange-500 text-orange-500" />
                                                        </div>
                                                    ) : (
                                                        <Star
                                                            className={`w-3 h-3 md:w-4 md:h-4 ${isFull
                                                                ? 'fill-orange-500 text-orange-500'
                                                                : 'text-gray-300 dark:text-gray-700 group-hover:text-orange-300'
                                                                }`}
                                                        />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-xs text-gray-400">Avg:</span>
                                        <span className="text-lg font-bold text-gray-900 dark:text-white">
                                            {avgRating ? Number(avgRating).toFixed(1) : 'N/A'}
                                        </span>
                                        <span className="text-xs text-gray-500">
                                            {userRating ? `(You: ${userRating})` : '(Rate it)'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-wrap justify-center md:justify-start gap-4 text-sm mb-4 text-gray-600 dark:text-gray-300 items-center">
                            <span className="capitalize px-3 py-1 border border-gray-300 dark:border-zinc-700 rounded-full">{activeManga.status}</span>
                            <>
                                <span>•</span>
                                <span className="font-medium text-gray-900 dark:text-white">{activeManga.author || 'Unknown'}</span>
                            </>
                        </div>

                        {/* Genres */}
                        {activeManga.genres && (
                            <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-6">
                                {activeManga.genres.split(',').filter(g => g.trim()).map((genre, idx) => (
                                    <span key={idx} className="px-3 py-1 text-xs font-medium bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 rounded-full border border-gray-200 dark:border-zinc-700">
                                        {genre.trim()}
                                    </span>
                                ))}
                            </div>
                        )}
                        <p className="text-gray-600 dark:text-gray-300 text-sm mb-6 max-w-2xl">{activeManga.description}</p>
                        <div className="flex justify-center md:justify-start gap-4">
                            {chapters.length > 0 && (
                                <button onClick={() => navigate('reader', { manga: activeManga, chapter: chapters[0].chapter_number })} className="px-8 py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-lg shadow-lg active:scale-95 transition-all">Start Reading</button>
                            )}
                            <button onClick={() => toggleBookmark(activeManga.id)} className={`p-3 rounded-xl transition-all duration-300 transform hover:scale-105 active:scale-95 shadow-md ${isBookmarked ? 'bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-orange-500/30' : 'bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-500 hover:text-orange-500'}`}>
                                <Heart className={`w-6 h-6 transition-transform duration-300 ${isBookmarked ? 'fill-current scale-110' : ''}`} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 mt-12">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold dark:text-white">Chapters ({chapters.length})</h3>
                    <button onClick={() => setChaptersDesc(!chaptersDesc)} className="flex items-center gap-2 text-sm font-medium text-orange-500">{chaptersDesc ? <ArrowDown className="w-4 h-4" /> : <ArrowUp className="w-4 h-4" />} Sort</button>
                </div>
                <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                    <div className="max-h-[600px] overflow-y-auto">
                        {chapters.map(ch => (
                            <div key={ch.id} onClick={() => navigate('reader', { manga: activeManga, chapter: ch.chapter_number })} className="flex justify-between p-4 border-b border-gray-100 dark:border-zinc-800 hover:bg-orange-50 dark:hover:bg-zinc-800/50 cursor-pointer">
                                <span className="font-medium dark:text-gray-200">{ch.title && ch.title !== String(ch.chapter_number) ? ch.title : `Chapter ${ch.chapter_number}`}</span>
                                <div className="flex items-center gap-4">
                                    <span className="text-xs text-gray-400">{new Date(ch.created_at || Date.now()).toLocaleDateString()}</span>
                                    <button className="px-3 py-1 text-xs font-bold bg-gray-100 dark:bg-zinc-700 hover:bg-orange-600 hover:text-white rounded-full transition-colors">Read</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Comment Section */}
            <div className="max-w-7xl mx-auto px-4 mt-12">
                <CommentSection mangaId={activeManga.id} user={user} />
            </div>
        </div>
    );
};

export default Detail;
