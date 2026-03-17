import React from 'react';
import { MangaLogo } from './MangaLogo';

const Footer = ({ navigate }) => (
    <footer className="bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 py-12 mt-12">
        <div className="max-w-7xl mx-auto px-4">
            {/* Main Footer Content */}
            <div className="text-center">
                <div className="flex justify-center items-center gap-2 mb-4">
                    <div className="rounded-lg overflow-hidden shadow-sm">
                        <MangaLogo className="w-10 h-10" />
                    </div>
                    <span className="text-2xl font-bold text-gray-800 dark:text-white">
                        Manga<span className="text-orange-500">Web</span>
                    </span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-6">
                    Your ultimate destination for reading manga online. Enjoy thousands of titles with a seamless reading experience.
                </p>

                {/* DMCA Link */}
                <button
                    onClick={() => navigate('dmca')}
                    className="text-sm font-medium text-orange-600 hover:text-orange-700 dark:text-orange-500 dark:hover:text-orange-400 transition-colors"
                >
                    DMCA Policy
                </button>
            </div>

            {/* Copyright */}
            <div className="mt-8 text-center text-xs text-gray-600 dark:text-zinc-600">
                © 2024 MangaWeb. All rights reserved.
            </div>
        </div>
    </footer>
);

export default Footer;
