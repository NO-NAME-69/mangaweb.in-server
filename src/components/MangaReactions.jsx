import React, { useState, useEffect } from 'react';
import { api } from '../api';

const REACTION_EMOJIS = [
    { type: 'upvote', emoji: '👍', label: 'Upvote' },
    { type: 'funny', emoji: '😂', label: 'Funny' },
    { type: 'love', emoji: '😍', label: 'Love' },
    { type: 'surprised', emoji: '😮', label: 'Surprised' },
    { type: 'angry', emoji: '😠', label: 'Angry' },
    { type: 'sad', emoji: '😢', label: 'Sad' },
];

const MangaReactions = ({ mangaId, chapter, user }) => {
    const [reactions, setReactions] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchReactions = async () => {
        try {
            const data = await api.getReactions(mangaId, chapter);
            setReactions(data || []);
        } catch (e) {
            console.error("Failed to load reactions:", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReactions();
    }, [mangaId, chapter, user]);

    const handleReaction = async (type) => {
        if (!user) return alert("Please login to react.");

        // Optimistic UI Update
        const oldReactions = [...reactions];
        let typeExists = false;

        const newReactions = reactions.map(r => {
            if (r.reaction_type === type) {
                typeExists = true;
                return {
                    ...r,
                    count: r.user_reacted ? Math.max(0, Number(r.count) - 1) : Number(r.count) + 1,
                    user_reacted: r.user_reacted ? 0 : 1
                };
            }
            return r;
        });

        if (!typeExists) {
            newReactions.push({ reaction_type: type, count: 1, user_reacted: 1 });
        }

        setReactions(newReactions);

        try {
            await api.toggleReaction(mangaId, chapter, type);
            // Re-fetch to guarantee accuracy, optional
            // fetchReactions(); 
        } catch (e) {
            console.error("Failed to toggle reaction:", e);
            alert("Failed to save reaction.");
            setReactions(oldReactions); // Revert
        }
    };

    if (loading) return null; // Don't block UI with loading state here

    const totalReactions = reactions.reduce((sum, r) => sum + Number(r.count), 0);

    return (
        <div className="flex flex-col items-center my-8">
            <h3 className="text-xl font-bold dark:text-gray-100 mb-2">What do you think?</h3>
            <p className="text-sm text-gray-500 mb-6">{totalReactions} Reactions</p>

            <div className="flex flex-wrap justify-center gap-4 sm:gap-8">
                {REACTION_EMOJIS.map(({ type, emoji, label }) => {
                    const data = reactions.find(r => r.reaction_type === type);
                    const count = data?.count || 0;
                    const isActive = data?.user_reacted === 1;

                    return (
                        <button
                            key={type}
                            onClick={() => handleReaction(type)}
                            className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all hover:scale-110 active:scale-95 group ${isActive ? 'bg-zinc-100 dark:bg-zinc-800 ring-2 ring-orange-500' : ''}`}
                        >
                            <span className="text-3xl sm:text-4xl mb-2 drop-shadow-md group-hover:-translate-y-1 transition-transform">
                                {emoji}
                            </span>
                            <span className="font-bold text-gray-900 dark:text-white text-lg leading-none mb-1">
                                {count}
                            </span>
                            <span className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                                {label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default MangaReactions;
