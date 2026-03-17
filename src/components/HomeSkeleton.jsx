import React from 'react';

const CardSkeleton = () => (
    <div className="flex flex-col gap-2 animate-pulse">
        <div className="relative aspect-[2/3] rounded-xl bg-gray-300 dark:bg-zinc-800/80 w-full" />
    </div>
);

export default function HomeSkeleton() {
    return (
        <div className="max-w-7xl mx-auto px-4 py-6">
            {/* Hero Skeleton (exact size match for real hero) */}
            <div className="w-full h-[300px] sm:h-[400px] md:h-[460px] rounded-2xl mb-8 bg-gray-300 dark:bg-zinc-800/80 animate-pulse" />

            <section className="mb-12">
                <div className="h-8 w-48 bg-gray-300 dark:bg-zinc-800/80 rounded animate-pulse mb-6" />
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-x-4 sm:gap-y-8">
                    {[...Array(6)].map((_, i) => <CardSkeleton key={i} />)}
                </div>
            </section>

            <section>
                <div className="h-8 w-48 bg-gray-300 dark:bg-zinc-800/80 rounded animate-pulse mb-6" />
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-x-4 sm:gap-y-8">
                    {[...Array(12)].map((_, i) => <CardSkeleton key={i} />)}
                </div>
            </section>
        </div>
    );
}
