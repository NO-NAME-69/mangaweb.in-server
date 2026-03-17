import React from 'react';
import { User, Sun, Moon, Compass, Bookmark, BookOpen, Search } from 'lucide-react';

// Internal SearchBar Component
const SearchBar = ({ searchQuery, setSearchQuery, onSearch }) => {
    return (
        <div className="relative w-full">
            <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onSearch && onSearch()}
                className="w-full bg-gray-100 dark:bg-zinc-800 text-gray-800 dark:text-gray-200 px-4 py-2 md:py-2.5 pl-9 rounded-full focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all text-sm shadow-inner"
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 md:w-4 md:h-4 text-gray-400" />
        </div>
    );
};

// Simple Logo Component if MangaLogo is not imported
const DefaultLogo = ({ className }) => (
    <BookOpen className={className + " text-white"} />
);

const Navbar = ({ darkMode, toggleDarkMode, currentView, navigate, searchQuery, setSearchQuery }) => {
    return (
        <nav className="sticky top-0 z-50 w-full bg-white dark:bg-zinc-900 border-b border-gray-200 dark:border-zinc-800 shadow-sm transition-colors duration-200">
            <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-2 md:gap-4">

                {/* Logo */}
                <div className="flex items-center gap-2 cursor-pointer shrink-0" onClick={() => navigate && navigate('home')}>
                    <div className="bg-orange-500 p-1.5 rounded-lg">
                        <DefaultLogo className="w-5 h-5" />
                    </div>
                    <span className="text-lg md:text-xl font-bold tracking-tight text-gray-800 dark:text-white hidden sm:block">
                        Manga<span className="text-orange-500">Web</span>
                    </span>
                </div>

                {/* COMPACT SEARCH BAR */}
                <div className="flex-1 max-w-[22rem]">
                    <SearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        onSearch={() => navigate && navigate('browse', { search: searchQuery })}
                    />
                </div>

                {/* Navigation Items */}
                <div className="flex items-center gap-1 sm:gap-4 shrink-0">

                    <button
                        onClick={() => navigate && navigate('browse')}
                        className={`p-2 md:p-0 ${currentView === 'browse' ? 'text-orange-500' : 'text-gray-600 dark:text-gray-300'}`}
                    >
                        <span className="hidden md:block text-sm font-medium">Browse</span>
                        <Compass className="w-6 h-6 md:hidden" />
                    </button>

                    <button
                        onClick={() => navigate && navigate('library')}
                        className={`p-2 md:p-0 ${currentView === 'library' ? 'text-orange-500' : 'text-gray-600 dark:text-gray-300'}`}
                    >
                        <span className="hidden md:block text-sm font-medium">Library</span>
                        <Bookmark className="w-6 h-6 md:hidden" />
                    </button>

                    <button
                        onClick={() => navigate && navigate('profile')}
                        className={`p-2 rounded-full ${currentView === 'profile' ? 'text-orange-500' : 'text-gray-600 dark:text-gray-300'} relative`}
                    >
                        <User className="w-6 h-6 md:w-5 md:h-5" />
                    </button>

                    <button onClick={toggleDarkMode} className="p-2 text-gray-600 dark:text-gray-300">
                        {darkMode ? <Sun className="w-6 h-6 md:w-5 md:h-5 text-orange-400" /> : <Moon className="w-6 h-6 md:w-5 md:h-5" />}
                    </button>
                </div>
            </div>
        </nav>
    );
};

export default Navbar;