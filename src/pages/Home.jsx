import React, { useEffect, useState } from 'react';
import { Heart, Clock, Loader2 } from 'lucide-react';
import HeroSection from '../components/HeroSection';
import MangaCard from '../components/MangaCard';
import HomeSkeleton from '../components/HomeSkeleton';
import { api } from '../api';

export default function Home({ navigate, bookmarks }) {
    const [popularManga, setPopularManga] = useState([]);
    const [latestManga, setLatestManga] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showAllLatest, setShowAllLatest] = useState(false);


    useEffect(() => {
        const loadData = async () => {
            // Small delay to let the page render first (improves perceived performance)
            await new Promise(resolve => setTimeout(resolve, 100));
            try {
                const [pop, lat] = await Promise.all([api.getPopular(), api.getLatest()]);
                setPopularManga(pop);
                setLatestManga(lat);
            } catch (e) {
                console.error("Failed to load home data", e);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, []);

    if (isLoading) return <HomeSkeleton />;

    return (
        <div className="animate-fade-in max-w-7xl mx-auto px-4 py-6">
            {popularManga.length > 0 && <HeroSection manga={popularManga[0]} onClick={(m) => navigate('detail', m)} />}
            <section className="mb-12">
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2 mb-6"><Heart className="w-6 h-6 text-red-500" /> Popular This Week</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-x-4 sm:gap-y-8">
                    {popularManga.map(m => <MangaCard key={m.id} manga={m} onClick={() => navigate('detail', m)} isBookmarked={bookmarks.includes(m.id)} />)}
                </div>
            </section>
            <section>
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2"><Clock className="w-6 h-6 text-blue-500" /> Latest Updates</h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-x-4 sm:gap-y-8">
                    {latestManga.slice(0, showAllLatest ? latestManga.length : 12).map(m => (
                        <MangaCard key={m.id} manga={m} onClick={() => navigate('detail', m)} isBookmarked={bookmarks.includes(m.id)} />
                    ))}
                </div>
                {!showAllLatest && latestManga.length > 12 && (
                    <div className="flex justify-center mt-8">
                        <button
                            onClick={() => setShowAllLatest(true)}
                            className="group relative px-8 py-3 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-400 hover:to-red-400 text-white font-bold rounded-full transition-all duration-300 transform hover:scale-105 shadow-[0_0_20px_rgba(249,115,22,0.5)] hover:shadow-[0_0_30px_rgba(249,115,22,0.8)]"
                        >
                            <span className="flex items-center gap-2">
                                View More Updates
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 group-hover:translate-y-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </span>
                        </button>
                    </div>
                )}
            </section>
        </div>
    );
}
