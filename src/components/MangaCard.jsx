import React from 'react';
import { Check, Eye, Star } from 'lucide-react';
import { getThumbnailUrl } from '../api';

const formatViews = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return num;
};

const MangaCard = ({ manga, onClick, isBookmarked, compact = false }) => (
    <div onClick={() => onClick(manga)} className="group relative cursor-pointer flex flex-col gap-2">
        <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-gray-200 dark:bg-zinc-800 shadow-sm group-hover:shadow-md transition-all duration-300">
            <img
                src={getThumbnailUrl(manga)}
                alt={manga.title}
                loading="lazy"
                onError={(e) => e.target.src = `https://placehold.co/300x450/222/fff?text=${encodeURIComponent(manga.title)}`}
                className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute top-2 right-2">
                <span className="px-2 py-1 text-xs font-bold rounded-md bg-black/60 text-white backdrop-blur-md flex items-center gap-1 shadow-sm">
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" /> {manga.rating > 0 ? manga.rating : 'NR'}
                </span>
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-3 text-white transition-transform duration-300 transform translate-y-2 group-hover:translate-y-0 bg-gradient-to-t from-black/80 to-transparent">
                <h3 className="font-bold text-sm line-clamp-2 leading-tight mb-1 filter drop-shadow-md">{manga.title}</h3>
                <div className="flex items-center justify-between text-xs opacity-90 font-medium">
                    <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${manga.status === 'ongoing' ? 'bg-green-500' : 'bg-blue-500'}`}></span> {manga.status}</span>
                    <span className="flex items-center gap-0.5"><Eye className="w-3 h-3" /> {formatViews(manga.views || 0)}</span>
                </div>
            </div>
        </div>
    </div>
);

export default React.memo(MangaCard);
