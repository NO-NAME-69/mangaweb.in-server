import React from 'react';
import { getThumbnailUrl } from '../api';

const HeroSection = ({ manga, onClick }) => {
    if (!manga) return null;
    return (
        <div className="relative w-full h-[300px] sm:h-[400px] md:h-[460px] overflow-hidden rounded-2xl mb-8 group cursor-pointer" onClick={() => onClick(manga)}>
            {/* ⚠️ RESTORED: Opacity back to 50/30 for transparent effect */}
            <div className="absolute inset-0 bg-cover bg-center blur-xl opacity-50 dark:opacity-30 scale-110" style={{ backgroundImage: `url('${getThumbnailUrl(manga)}')` }} />
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent" />
            {/* Grid Container */}
            <div className="relative h-full grid grid-cols-12 gap-3 sm:gap-4 p-4 sm:p-6 md:p-12 items-start md:items-center md:content-center text-white">

                {/* 1. Badges (Mobile: Top, Desktop: Right - Overlapping) */}
                <div className="col-span-12 md:col-start-4 md:col-span-9 flex flex-wrap gap-2 z-10">
                    <span className="px-3 py-1 bg-orange-600 text-xs font-bold uppercase tracking-wider rounded-full shadow-lg">Featured</span>
                    {manga.status && (
                        <span className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full shadow-lg border border-white/10 backdrop-blur-sm ${manga.status.toLowerCase() === 'ongoing' ? 'bg-green-600/80' : 'bg-blue-600/80'
                            }`}>
                            {manga.status}
                        </span>
                    )}
                    {manga.rating > 0 && <span className="px-3 py-1 bg-yellow-500/80 backdrop-blur-sm text-xs font-bold uppercase tracking-wider rounded-full shadow-lg border border-white/10">★ {manga.rating}</span>}
                </div>

                {/* 2. Title (Mobile: Top, Desktop: Right - Overlapping) */}
                <h1 className="col-span-12 md:col-start-4 md:col-span-9 text-xl sm:text-2xl md:text-4xl lg:text-5xl font-black leading-tight line-clamp-2 drop-shadow-lg z-10 mb-2 md:mb-0">
                    {manga.title}
                </h1>

                {/* 3. Image (Mobile: Left, Desktop: Left Main - Underneath) */}
                <div className="col-span-4 md:col-start-1 md:col-span-3 md:row-start-1 md:row-span-3 aspect-[2/3] rounded-lg shadow-2xl overflow-hidden border-2 border-white/10 transform group-hover:-rotate-2 transition-transform duration-500 self-center">
                    <img src={getThumbnailUrl(manga)} alt="Featured" fetchpriority="high" className="w-full h-full object-cover" />
                </div>

                {/* 4. Details Wrapper (Mobile: Right, Desktop: Right - Overlapping) */}
                <div className="col-span-8 md:col-start-4 md:col-span-9 flex flex-col justify-center h-full text-white z-10">
                    {manga.genres && (
                        <div className="flex flex-wrap gap-1.5 mb-2 md:mb-4 text-[10px] sm:text-xs md:text-sm font-medium text-gray-200">
                            {manga.genres.split(',').map((g, i) => (
                                <span key={i} className="px-2 py-0.5 border border-white/30 rounded-md bg-black/20">{g.trim()}</span>
                            ))}
                        </div>
                    )}

                    <p className="text-gray-100/90 text-xs sm:text-sm md:text-lg line-clamp-3 md:line-clamp-4 mb-3 md:mb-6 max-w-xl drop-shadow-md">
                        {manga.description && manga.description !== 'No description available locally.' ? manga.description : `Join ${manga.views} others in reading this popular series!`}
                    </p>

                    <div className="flex gap-4 items-center">
                        <button className="px-4 py-2 md:px-8 md:py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white text-sm md:text-base font-bold rounded-xl transition-all shadow-[0_0_20px_rgba(249,115,22,0.4)] hover:shadow-[0_0_30px_rgba(249,115,22,0.6)] hover:scale-105 active:scale-95">
                            Start Reading
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HeroSection;
