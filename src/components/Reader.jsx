import React, { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react';
import { ChevronLeft, ChevronRight, Infinity as InfinityIcon, ArrowDownCircle } from 'lucide-react';
import { getPageUrl, api } from '../api';
import { AdsterraBanner } from './AdsterraBanner';
import CommentSection from './CommentSection';

// Cache detected working image extension per manga to avoid repeated 404s across chapters
const extCache = new Map(); // key: manga.id, value: 'jpg' | 'webp' | ...
const loadStoredExt = (mangaId) => {
    try {
        return localStorage.getItem(`mw_ext_${mangaId}`);
    } catch { return null; }
};
const storeExt = (mangaId, ext) => {
    try { localStorage.setItem(`mw_ext_${mangaId}`, ext); } catch { /* ignore */ }
};

// --- Single Page Component ---
// --- Single Page Component ---
const ReaderPage = ({ folderPath, pageNum, onNext, onStop, onVisible, forcedExt, onFormatFound }) => {
    const defaultExtensions = ['jpg', 'jpeg', 'webp', 'png', 'gif', 'avif', 'bmp'];
    const extensions = React.useMemo(() => {
        if (forcedExt && defaultExtensions.includes(forcedExt)) {
            return [forcedExt, ...defaultExtensions.filter(e => e !== forcedExt)];
        }
        return defaultExtensions;
    }, [forcedExt]);

    const [extIndex, setExtIndex] = useState(0);
    const [isError, setIsError] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const imgRef = useRef(null);

    useEffect(() => {
        setExtIndex(0);
        setIsLoaded(false); // Reset load state if forceExt changes
    }, [forcedExt]);

    const url = getPageUrl(folderPath, pageNum, extensions[extIndex]);

    useEffect(() => {
        if (!imgRef.current) return;
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) onVisible(pageNum);
                });
            },
            { root: null, rootMargin: '0px', threshold: 0.1 }
        );
        observer.observe(imgRef.current);
        return () => {
            if (imgRef.current) observer.unobserve(imgRef.current);
            observer.disconnect();
        };
    }, [pageNum, onVisible]);

    const handleError = (e) => {
        // e.target.style.display = 'none'; // Don't hide, just retry
        const nextIndex = extIndex + 1;
        if (nextIndex < extensions.length) {
            setExtIndex(nextIndex);
            // Retry logic typically handled by React re-render with new URL
        } else {
            setIsError(true);
            onStop(pageNum);
        }
    };

    if (isError) return (
        <div className="w-full h-96 flex items-center justify-center bg-zinc-900 text-red-500 mb-2">
            Page {pageNum} Failed
        </div>
    );

    return (
        <div className={`relative w-full mb-1 ${!isLoaded ? 'min-h-[100vh] bg-zinc-900 animate-pulse flex items-center justify-center' : 'min-h-0'}`}>
            {!isLoaded && <span className="text-zinc-700 font-bold text-4xl">Page {pageNum}</span>}
            <img
                ref={imgRef}
                src={url}
                alt={`Page ${pageNum}`}
                className={`w-full h-auto block transition-opacity duration-300 ${isLoaded ? 'opacity-100' : 'opacity-0 absolute top-0 left-0 h-full object-contain'}`}
                loading="lazy"
                onLoad={() => {
                    setIsLoaded(true);
                    onNext(pageNum);
                    if (onFormatFound && !forcedExt) {
                        onFormatFound(extensions[extIndex]);
                    }
                }}
                onError={handleError}
            />
        </div>
    );
};

// --- Single Chapter Component ---
const SingleChapterRenderer = ({ manga, chapter, onRead, navigate, infiniteScroll, onActive, user, startFromBottom, isLatest }) => {
    const currentChapterObj = manga.chapters?.find(c => c.chapter_number === chapter);
    const folderPath = currentChapterObj?.folder_path;

    // Remember the first successful image extension for this manga to avoid 404 retries across chapters
    const [detectedExt, setDetectedExt] = useState(() => extCache.get(manga.id) ?? loadStoredExt(manga.id) ?? null);
    // Track the highest page we should attempt; lowered when we hit a missing page
    const [pageCeiling, setPageCeiling] = useState(() => currentChapterObj?.page_count || 9999);

    const initialCount = (extKnown) => {
        const target = Math.min(currentChapterObj?.page_count || 10, 10);
        return extKnown ? target : 1; // only first page until a working extension is known
    };

    const [loadedPages, setLoadedPages] = useState(() => {
        return Array.from({ length: initialCount(Boolean(detectedExt)) }, (_, i) => i + 1);
    });

    // Report read status when this chapter mounts (or becomes active)
    // NOTE: chapter can be 0, so check `!= null` not just truthy
    useEffect(() => {
        if (manga?.id && chapter != null) {
            onRead(manga.id, chapter);
            api.incrementView(manga.id);
        }
    }, [manga.id, chapter]);

    // Detect when this chapter is "active" (crosses center of screen)
    useEffect(() => {
        if (!chapterRef.current || !onActive) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    onActive(chapter);
                }
            },
            { rootMargin: '-50% 0px -50% 0px' }
        );
        observer.observe(chapterRef.current);
        return () => observer.disconnect();
    }, [chapter, onActive]);

    const preloadedPages = useRef(new Set());
    const chapterRef = useRef(null);

    const handlePageVisible = useCallback((pageNum) => {
        // Only preload once we know the working extension to avoid 404 spam
        if (!folderPath || !detectedExt) return;
        for (let i = 1; i <= 4; i++) {
            const targetPage = pageNum + i;
            const cacheKey = `${chapter}-${targetPage}`;
            if (preloadedPages.current.has(cacheKey)) continue;
            preloadedPages.current.add(cacheKey);
            const img = new Image();
            img.src = getPageUrl(folderPath, targetPage, detectedExt);
        }
    }, [chapter, folderPath, detectedExt]);

    const handleNextPage = (pageNum) => {
        const next = pageNum + 1;
        if (next > pageCeiling) return;
        setLoadedPages(prev => prev.includes(next) ? prev : [...prev, next]);
    };

    const handleStop = (pageNum) => {
        // Assume pages beyond first missing are absent; stop rendering above this point
        setPageCeiling(Math.min(pageCeiling, pageNum - 1));
        setLoadedPages(prev => prev.filter(p => p < pageNum));
    };

    const goToChapter = (direction) => {
        const allChapters = [...(manga.chapters || [])].sort((a, b) => a.chapter_number - b.chapter_number);
        const currentIndex = allChapters.findIndex(c => c.chapter_number === chapter);
        if (currentIndex !== -1) {
            const nextIndex = currentIndex + direction;
            if (nextIndex >= 0 && nextIndex < allChapters.length) {
                navigate('reader', { manga, chapter: allChapters[nextIndex].chapter_number });
            }
        }
    };

    if (!folderPath) return <div className="text-white p-10 text-center">Chapter {chapter} not found.</div>;

    // Reload cached extension when switching to another manga
    useEffect(() => {
        setDetectedExt(extCache.get(manga.id) ?? loadStoredExt(manga.id) ?? null);
        setPageCeiling(currentChapterObj?.page_count || 9999);
        const count = initialCount(Boolean(extCache.get(manga.id) ?? loadStoredExt(manga.id)));
        setLoadedPages(Array.from({ length: count }, (_, i) => i + 1));
    }, [manga.id, folderPath, currentChapterObj?.page_count]);

    // When we finally learn a working extension, expand the page list
    useEffect(() => {
        if (!detectedExt) return;
        const desired = initialCount(true);
        setLoadedPages(prev => {
            if (prev.length >= desired) return prev;
            const pages = new Set(prev);
            for (let i = 1; i <= desired && i <= pageCeiling; i++) pages.add(i);
            return Array.from(pages).sort((a, b) => a - b);
        });
    }, [detectedExt, pageCeiling]);

    return (
        <div id={`chapter-${chapter}`} ref={chapterRef} className="chapter-wrapper flex flex-col items-center w-full mb-12">

            {/* If Infinite Scroll is ON, we show a clean separator instead of full header/buttons */}
            {infiniteScroll && (
                <div className="w-full bg-zinc-900/80 text-orange-500 font-mono font-bold text-center py-4 text-lg border-t border-b border-zinc-800 my-8">
                    Chapter {chapter}
                </div>
            )}

            <AdsterraBanner key={`ad-top-${chapter}`} />

            {/* Standard Nav Buttons (Only if Infinite Scroll is OFF) */}
            {!infiniteScroll && (
                <div className="w-full px-4 py-8 flex gap-4">
                    <button onClick={() => goToChapter(-1)} className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-bold transition-colors flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" /> Prev</button>
                    <button onClick={() => goToChapter(1)} className="flex-1 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-bold transition-colors flex items-center justify-center gap-2">Next <ChevronRight className="w-4 h-4" /></button>
                </div>
            )}

            {loadedPages.map(pageNum => (
                <ReaderPage
                    key={`${chapter}-${pageNum}`}
                    folderPath={folderPath}
                    pageNum={pageNum}
                    onNext={handleNextPage}
                    onStop={handleStop}
                    onVisible={handlePageVisible}
                    forcedExt={detectedExt}
                    onFormatFound={!detectedExt ? (ext => { extCache.set(manga.id, ext); storeExt(manga.id, ext); setDetectedExt(ext); }) : null}
                />
            ))}

            <AdsterraBanner key={`ad-bottom-${chapter}`} />

            {isLatest && (
                <div className="w-full py-16 flex flex-col items-center justify-center text-zinc-500">
                    <div className="w-16 h-1 bg-zinc-800 mb-8 rounded-full"></div>
                    <span className="text-4xl font-black tracking-widest opacity-50">END</span>
                    <p className="mt-2 text-sm opacity-50 uppercase tracking-widest">No more chapters</p>
                </div>
            )}

            {/* Context Actions (Nav) - Only if Infinite Scroll is OFF */}
            {!infiniteScroll && (
                <div className="w-full px-4 mt-8 mb-8 flex gap-4">
                    <button onClick={() => goToChapter(-1)} className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-bold transition-colors flex items-center justify-center gap-2"><ChevronLeft className="w-4 h-4" /> Prev</button>
                    <button onClick={() => goToChapter(1)} className="flex-1 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-bold transition-colors flex items-center justify-center gap-2">Next <ChevronRight className="w-4 h-4" /></button>
                </div>
            )}

            {!infiniteScroll && (
                <div className="w-full px-4 mt-12 mb-8">
                    <div className="bg-zinc-900/50 p-4 rounded-xl border border-zinc-800">
                        <CommentSection mangaId={manga.id} chapter={chapter} user={user} />
                    </div>
                </div>
            )}
        </div>
    );
};

// --- Main Reader Component ---
const Reader = ({ manga, chapter, navigate, onRead, user }) => {
    // Safety check for crash prevention
    if (!manga) return <div className="min-h-screen bg-[#111] flex items-center justify-center text-white">Loading...</div>;

    const [showHeader, setShowHeader] = useState(true);
    const lastScrollY = useRef(0);
    const [displayChapter, setDisplayChapter] = useState(chapter);

    // Infinite Scroll State
    const [infiniteScroll, setInfiniteScroll] = useState(() => {
        try { return localStorage.getItem('mw_infinite_scroll') === 'true'; } catch { return false; }
    });

    const [renderedChapters, setRenderedChapters] = useState([chapter]);
    // Track chapters loaded via "Scroll Up" so we can render them fully immediately
    const [upwardChapters, setUpwardChapters] = useState(new Set());

    const prevFirstChapter = useRef(chapter);

    useEffect(() => {
        localStorage.setItem('mw_infinite_scroll', infiniteScroll);
    }, [infiniteScroll]);

    // Reset when URL chapter changes (manual navigation)
    useEffect(() => {
        setRenderedChapters([chapter]);
        setDisplayChapter(chapter);
        setUpwardChapters(new Set()); // Reset direction tracking
        window.scrollTo(0, 0);
        prevFirstChapter.current = chapter;
    }, [manga.id, chapter]);

    // Header Hiding
    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;
            if (currentScrollY > lastScrollY.current && currentScrollY > 100) setShowHeader(false);
            else setShowHeader(true);
            lastScrollY.current = currentScrollY;
        };
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    // Load Next Chapter Logic
    const loadNextChapter = useCallback(() => {
        if (!infiniteScroll) return;

        setRenderedChapters(prev => {
            const lastChap = prev[prev.length - 1];
            const allChapters = [...(manga.chapters || [])].sort((a, b) => a.chapter_number - b.chapter_number);
            const idx = allChapters.findIndex(c => c.chapter_number === lastChap);
            if (idx !== -1 && idx < allChapters.length - 1) {
                const nextChap = allChapters[idx + 1].chapter_number;
                if (!prev.includes(nextChap)) {
                    return [...prev, nextChap];
                }
            }
            return prev;
        });
    }, [infiniteScroll, manga.chapters]);

    const loadPrevChapter = useCallback(() => {
        if (!infiniteScroll) return;
        setRenderedChapters(prev => {
            const firstChap = prev[0];
            const allChapters = [...(manga.chapters || [])].sort((a, b) => a.chapter_number - b.chapter_number);
            const idx = allChapters.findIndex(c => c.chapter_number === firstChap);
            if (idx > 0) {
                const prevChap = allChapters[idx - 1].chapter_number;
                if (!prev.includes(prevChap)) {
                    // Pre-loading previous
                    prevFirstChapter.current = firstChap;
                    // Mark as upward
                    setUpwardChapters(current => new Set(current).add(prevChap));
                    return [prevChap, ...prev];
                }
            }
            return prev;
        });
    }, [infiniteScroll, manga.chapters]);

    // Scroll Restoration logic
    useLayoutEffect(() => {
        if (renderedChapters.length > 0 && renderedChapters[0] !== prevFirstChapter.current) {
            // We prepended a chapter!
            const anchorChapterId = `chapter-${prevFirstChapter.current}`;
            const element = document.getElementById(anchorChapterId);
            if (element) {
                element.scrollIntoView({ block: 'start' });
                // Update ref to current top logic
                prevFirstChapter.current = renderedChapters[0];
            }
        }
    }, [renderedChapters]);

    // Observer to Trigger Loading
    useEffect(() => {
        const observerOptions = { root: null, rootMargin: '400px', threshold: 0 };
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    if (entry.target.id === 'sentinel-bottom') loadNextChapter();
                    if (entry.target.id === 'sentinel-top') loadPrevChapter();
                }
            });
        }, observerOptions);

        const bSentinel = document.getElementById('sentinel-bottom');
        const tSentinel = document.getElementById('sentinel-top');
        if (bSentinel) observer.observe(bSentinel);
        if (tSentinel) observer.observe(tSentinel);

        return () => observer.disconnect();
    }, [loadNextChapter, loadPrevChapter, renderedChapters]); // Re-bind when renderedChapters changes

    // Update URL & Header when chapters come into view (Center-Line Detection)
    const handleChapterActive = useCallback((chapNum) => {
        setDisplayChapter(chapNum);
        // Silent URL replace
        if (chapNum !== chapter) {
            const newUrl = `/manga/${manga.id}/chapter/${chapNum}`;
            window.history.replaceState(null, '', newUrl);
        }
    }, [manga.id, chapter]);

    const toggleInfiniteScroll = () => {
        const newValue = !infiniteScroll;
        setInfiniteScroll(newValue);

        if (!newValue) {
            // If turning OFF, strictly reset to the current visible chapter
            setRenderedChapters([displayChapter]);

            // If the URL doesn't match the visible chapter, update it
            if (displayChapter !== chapter) {
                navigate('reader', { manga, chapter: displayChapter });
            }
        }
    };

    const currentChapterObj = manga.chapters?.find(c => c.chapter_number === displayChapter);
    const currentChapTitle = currentChapterObj?.title || `Chapter ${displayChapter}`;

    // Nav for header
    const goToChapter = (direction) => {
        const allChapters = [...(manga.chapters || [])].sort((a, b) => a.chapter_number - b.chapter_number);
        const currentIndex = allChapters.findIndex(c => c.chapter_number === displayChapter);
        if (currentIndex !== -1) {
            const nextIndex = currentIndex + direction;
            if (nextIndex >= 0 && nextIndex < allChapters.length) {
                navigate('reader', { manga, chapter: allChapters[nextIndex].chapter_number });
            }
        }
    };

    return (
        <div className="min-h-screen bg-[#111] text-gray-200">
            {/* HEADER */}
            <div className={`fixed top-0 left-0 right-0 h-16 bg-zinc-900/95 backdrop-blur-sm border-b border-zinc-800 flex items-center justify-between px-4 z-50 transition-transform duration-300 ${showHeader ? 'translate-y-0' : '-translate-y-full'}`}>
                <div className="flex-1 min-w-0 flex items-center gap-4">
                    <button onClick={() => navigate('detail', manga)} className="p-2 hover:bg-zinc-800 rounded-full transition-colors flex-shrink-0"><ChevronLeft className="w-5 h-5 text-gray-400" /></button>
                    <div className="flex-1 min-w-0 mx-2">
                        <h2 className="font-bold text-white text-sm truncate">{manga.title}</h2>
                        <p className="text-xs text-gray-400 truncate">{currentChapTitle}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    <button
                        onClick={toggleInfiniteScroll}
                        className={`p-2 rounded-full transition-colors ${infiniteScroll ? 'bg-orange-600 text-white' : 'text-gray-400 hover:bg-zinc-800'}`}
                        title="Toggle Infinite Scroll"
                    >
                        <InfinityIcon className="w-5 h-5" />
                    </button>
                    {/* Only show nav buttons if Infinite Scroll is OFF or just for manual usage */}
                    <button onClick={() => goToChapter(-1)} className="p-2 hover:bg-zinc-800 rounded-full text-gray-400"><ChevronLeft className="w-5 h-5" /></button>
                    <button onClick={() => goToChapter(1)} className="p-2 hover:bg-zinc-800 rounded-full text-gray-400"><ChevronRight className="w-5 h-5" /></button>
                </div>
            </div>

            <div className="max-w-3xl mx-auto min-h-screen bg-black flex flex-col items-center">


                {/* SENTINEL TOP */}
                {infiniteScroll && <div id="sentinel-top" className="h-4 w-full bg-transparent" />}

                {/* Content Spacer for Header */}
                <div className="pt-16"></div>

                {renderedChapters.map(chapNum => (
                    <SingleChapterRenderer
                        key={chapNum}
                        manga={manga}
                        chapter={chapNum}
                        onRead={onRead}
                        navigate={navigate}
                        infiniteScroll={infiniteScroll}
                        onActive={handleChapterActive}
                        user={user}
                        startFromBottom={upwardChapters.has(chapNum)}
                        isLatest={manga.chapters && manga.chapters[0] && manga.chapters[0].chapter_number === chapNum}
                    />
                ))}

                {/* SENTINEL BOTTOM */}
                {infiniteScroll && <div id="sentinel-bottom" className="h-4 w-full bg-transparent" />}


            </div>
        </div>
    );
};

export default Reader;
