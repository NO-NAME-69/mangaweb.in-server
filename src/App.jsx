import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Reader from './components/Reader';
import LibraryView from './components/LibraryView';
import Profile from './components/Profile';
import DmcaPage from './pages/DmcaPage';
import Detail from './pages/Detail';
import Home from './pages/Home';
import Browse from './pages/Browse';
import { api } from './api';

/**
 * ------------------------------------------------------------------
 * 🚀 MAIN APP
 * ------------------------------------------------------------------
 */
export default function MangaWebApp() {

    const getStoredState = (key, initialValue) => {
        try {
            const stored = sessionStorage.getItem(key);
            return stored ? JSON.parse(stored) : initialValue;
        } catch (e) { return initialValue; }
    };

    const [view, setView] = useState(() => getStoredState('mw_view', 'home'));
    const [activeManga, setActiveManga] = useState(() => getStoredState('mw_active_manga', null));
    const [activeChapter, setActiveChapter] = useState(() => getStoredState('mw_active_chapter', null));
    const [searchQuery, setSearchQuery] = useState(() => getStoredState('mw_search_query', ''));
    const [searchTrigger, setSearchTrigger] = useState(0);

    // -- NEW STATE FOR HISTORY --
    const [history, setHistory] = useState(() => {
        try { return JSON.parse(localStorage.getItem('mw_history') || '[]'); } catch { return []; }
    });

    const [bookmarks, setBookmarks] = useState([]);
    const [darkMode, setDarkMode] = useState(true);
    const [user, setUser] = useState(() => {
        const token = localStorage.getItem('mw_token');
        const name = localStorage.getItem('mw_username');
        return token ? { username: name } : null;
    });

    useEffect(() => {
        sessionStorage.setItem('mw_view', JSON.stringify(view));
        sessionStorage.setItem('mw_active_manga', JSON.stringify(activeManga));
        sessionStorage.setItem('mw_active_chapter', JSON.stringify(activeChapter));
        sessionStorage.setItem('mw_search_query', JSON.stringify(searchQuery));
    }, [view, activeManga, activeChapter, searchQuery]);

    // Theme Effect: Only handle dark mode class toggling
    useEffect(() => {
        if (darkMode) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
    }, [darkMode]);

    // Data Fetching Effect
    useEffect(() => {
        // Load bookmarks based on user state (no delay needed - from localStorage/cache)
        const loadBookmarks = async () => {
            if (user) {
                // Logged in: Fetch bookmark IDs from server
                try {
                    const library = await api.getUserLibrary();
                    const bookmarkIds = library.map(m => m.id);
                    setBookmarks(bookmarkIds);
                } catch (e) {
                    console.error("Failed to load bookmarks:", e);
                }
            } else {
                // Guest: Clear bookmarks to prevent dirty state
                setBookmarks([]);
            }
        };
        loadBookmarks();
    }, [user]); // Re-run when user logs in/out

    // Ensure full manga details (chapters) are loaded when needed
    useEffect(() => {
        if ((view === 'detail' || view === 'reader') && activeManga && !activeManga.chapters) {
            api.getManga(activeManga.id).then(fullData => {
                if (fullData) setActiveManga(fullData);
            });
        }
    }, [view, activeManga?.id]);

    // Increment View & Sync Rating when Active Manga Changes OR Reading New Chapter
    useEffect(() => {
        if (!activeManga?.id) return;

        const increment = async () => {
            console.log("Incrementing view for:", activeManga.title);
            try {
                await api.incrementView(activeManga.id);
                // Optimistically update local state so user sees it immediately
                setActiveManga(prev => ({ ...prev, views: (prev.views || 0) + 1 }));
            } catch (e) {
                console.error("View increment failed", e);
            }
        };

        // NOTE: activeChapter can be 0 (falsy), so use null-check
        if (view === 'reader' && activeChapter != null) {
            increment();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [view, activeManga?.id, activeChapter]);
    // ^ Dependency note: We only want to run when these specific values change to avoid loops with setActiveManga

    const addToHistory = async (id, chapter) => {
        const newEntry = { id, chapter, timestamp: Date.now() };
        const updatedHistory = [newEntry, ...history.filter(h => h.id !== id)]; // Keep only latest per manga
        setHistory(updatedHistory);
        localStorage.setItem('mw_history', JSON.stringify(updatedHistory));

        // Sync to server if logged in
        if (user) {
            try {
                await api.updateHistory(id, chapter);
            } catch (e) {
                console.error("Failed to sync history:", e);
            }
        }
    };

    // --- NAVIGATION LOGIC ---

    // Internal helper to update state without pushing to history
    const updateAppState = (newView, data) => {
        setView(newView);
        window.scrollTo(0, 0);

        if (newView === 'detail') {
            setActiveManga(data);
        } else if (newView === 'reader') {
            setActiveManga(data?.manga || activeManga);
            // NOTE: chapter can be 0 (falsy), so use null-check instead of || fallback
            setActiveChapter(data?.chapter != null ? data.chapter : activeChapter);
        } else if (newView === 'browse') {
            if (data?.search) {
                setSearchQuery(data.search);
                setSearchTrigger(prev => prev + 1);
            }
        }
    };

    // Handle Browser Back/Forward Buttons
    useEffect(() => {
        // Initial state replacement to capture landing page
        // We use the current view from storage/default as the initial history state
        const initialPath = view === 'home' ? '/' : `/${view}`;
        window.history.replaceState({ view, data: null }, '', initialPath);

        const handlePopState = (event) => {
            if (event.state && event.state.view) {
                updateAppState(event.state.view, event.state.data);
            } else {
                // Determine view from URL path if state is missing (e.g. reload or external nav)
                // note: this simple mapping relies on sessionStorage for data (manga/chapter)
                const path = window.location.pathname.substring(1); // remove leading /
                const viewFromPath = path || 'home';

                // Simple validation of supported views
                const validViews = ['home', 'browse', 'library', 'profile', 'dmca', 'detail', 'reader'];
                if (validViews.includes(viewFromPath)) {
                    updateAppState(viewFromPath, null);
                } else {
                    updateAppState('home', null);
                }
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    // Public navigation function
    const navigate = (newView, data = null) => {
        updateAppState(newView, data);

        let path = '/';
        if (newView !== 'home') {
            // Create nice clean URLs
            path = `/${newView}`;

            // Optional: Make URL more descriptive for Detail/Reader if data is available
            // This is purely cosmetic unless we implement deep-link fetching later
            if (newView === 'detail' && data?.id) {
                // Clean URL: /detail (using session storage for data)
                // If you want ID in URL: path = `/manga/${data.id}`; 
                // But for now keeping it simple as requested:
                path = '/detail';
            } else if (newView === 'reader' && data?.chapter != null) {
                path = '/reader';
            }
        }

        window.history.pushState({ view: newView, data }, '', path);
    };

    const toggleBookmark = async (id) => {
        if (user) {
            // Logged in: Update UI immediately, then sync to server
            const prevBookmarks = bookmarks; // Capture current state
            const newBookmarks = bookmarks.includes(id) ? bookmarks.filter(bId => bId !== id) : [...bookmarks, id];
            setBookmarks(newBookmarks); // Immediate UI update

            try {
                await api.toggleBookmark(id);
            } catch (e) {
                console.error("Failed to sync bookmark:", e);
                // Revert on error using captured state
                setBookmarks(prevBookmarks);
            }
        } else {
            // Guest: Prompt login
            alert("Please log in to save manga to your library.");
            navigate('profile');
        }
    };

    const handleLogin = (data) => {
        localStorage.setItem('mw_token', data.token);
        localStorage.setItem('mw_username', data.username);
        setUser({ username: data.username });
        navigate('home');
    };

    const handleLogout = () => {
        localStorage.removeItem('mw_token');
        localStorage.removeItem('mw_username');
        setUser(null);
        navigate('home');
    };

    return (
        <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-zinc-950 text-gray-900 dark:text-gray-100 transition-colors duration-200 font-sans">
            <style>{`
        ::-webkit-scrollbar { width: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
        .dark ::-webkit-scrollbar-thumb { background: #334155; }
        .dark ::-webkit-scrollbar-thumb:hover { background: #475569; }
        .animate-fade-in { animation: fadeIn 0.3s ease-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

            {view !== 'reader' && <Navbar darkMode={darkMode} toggleDarkMode={() => setDarkMode(!darkMode)} currentView={view} navigate={navigate} searchQuery={searchQuery} setSearchQuery={setSearchQuery} user={user} />}
            <main className="flex-grow">
                {view === 'home' && <Home navigate={navigate} bookmarks={bookmarks} />}
                {view === 'browse' && <Browse navigate={navigate} bookmarks={bookmarks} searchQuery={searchQuery} setSearchQuery={setSearchQuery} searchTrigger={searchTrigger} />}
                {view === 'library' && <LibraryView bookmarks={bookmarks} history={history} navigate={navigate} user={user} />}
                {view === 'profile' && <Profile user={user} onLogin={handleLogin} onLogout={handleLogout} />}
                {view === 'dmca' && <DmcaPage navigate={navigate} />}
                {view === 'detail' && <Detail activeManga={activeManga} navigate={navigate} bookmarks={bookmarks} toggleBookmark={toggleBookmark} user={user} />}
                {view === 'reader' && <Reader manga={activeManga} chapter={activeChapter} navigate={navigate} onRead={addToHistory} user={user} />}
            </main>
            {view !== 'reader' && <Footer navigate={navigate} />}
        </div>
    );
}
