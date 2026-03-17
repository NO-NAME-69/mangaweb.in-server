// ⚠️ Update this URL every time you restart Cloudflare!
// export const CLOUDFLARE_URL = "https://cut-gathering-worked-movement.trycloudflare.com";
// export const CLOUDFLARE_URL = "http://localhost:3000"; 
export const CLOUDFLARE_URL = "https://mangaweb.in"; // Main Domain
export const IMG_CDN = ""; // Use relative path (e.g. /imageserver/...) so it uses the same domain
export const API_BASE = `/api`;

// ⚠️ CRITICAL FIX: Must be false to see Database items
const USE_MOCK_DATA = false;

export const getThumbnailUrl = (manga) => {
    if (manga.cover_url) {
        const encodedPath = manga.cover_url.split('/').map(part => encodeURIComponent(part)).join('/');
        return `${IMG_CDN}/imageserver/${encodedPath}`;
    }
    // Fallback: If no cover exists, use a placeholder image service
    return `https://placehold.co/300x450/333/fff?text=${encodeURIComponent(manga.title || 'No Cover')}`;
};

export const getPageUrl = (folderPath, page, ext = 'jpg') => {
    const paddedPage = String(page).padStart(3, '0');
    return `${IMG_CDN}/imageserver/${folderPath}/${paddedPage}.${ext}`;
};

export const api = {
    getToken: () => localStorage.getItem('mw_token'),

    getPopular: async () => {
        if (USE_MOCK_DATA) return [];
        try {
            const res = await fetch(`${API_BASE}/popular`);
            if (!res.ok) throw new Error(`API Failed: ${res.status} ${res.statusText}`);
            const data = await res.json();
            return data;
        } catch (e) { console.error("getPopular Error:", e); return []; }
    },

    getLatest: async () => {
        if (USE_MOCK_DATA) return [];
        try {
            const res = await fetch(`${API_BASE}/latest`);
            if (!res.ok) throw new Error("API Failed");
            return await res.json();
        } catch (e) { console.error(e); return []; }
    },

    getGenres: async () => {
        if (USE_MOCK_DATA) return [];
        try {
            const res = await fetch(`${API_BASE}/genres`);
            if (!res.ok) throw new Error("API Failed");
            return await res.json();
        } catch (e) { console.error(e); return []; }
    },

    search: async (query, filters = {}) => {
        if (USE_MOCK_DATA) return [];
        try {
            const params = new URLSearchParams({ q: query, ...filters });
            const res = await fetch(`${API_BASE}/search?${params}`);
            if (!res.ok) throw new Error("API Failed");
            return await res.json();
        } catch (e) { console.error(e); return []; }
    },

    getManga: async (id) => {
        try {
            const token = api.getToken();
            const headers = {};
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch(`${API_BASE}/manga/${id}`, { headers });
            if (!res.ok) throw new Error("API Failed");
            return await res.json();
        } catch (e) { console.error(e); return null; }
    },

    getBatch: async (ids) => {
        if (!ids || ids.length === 0) return [];
        console.log(`[getBatch] Fetching ${ids.length} manga...`);
        const startTime = performance.now();
        try {
            const res = await fetch(`${API_BASE}/manga/batch`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids })
            });
            if (!res.ok) throw new Error('Batch fetch failed');
            const data = await res.json();
            const endTime = performance.now();
            console.log(`[getBatch] Fetched ${data.length} manga in ${(endTime - startTime).toFixed(2)}ms`);
            return data;
        } catch (e) {
            console.error('getBatch error:', e);
            return [];
        }
    },

    login: async (username, password) => {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        if (!res.ok) {
            const errorData = await res.json().catch(() => ({ error: 'Login failed' }));
            throw new Error(errorData.error || 'Login failed');
        }
        return await res.json();
    },

    register: async (username, password) => {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        if (!res.ok) {
            const errorData = await res.json().catch(() => ({ error: 'Registration failed' }));
            // Handle validation errors array
            if (errorData.errors && Array.isArray(errorData.errors)) {
                throw new Error(errorData.errors[0].msg || errorData.errors[0].message || 'Registration failed');
            }
            throw new Error(errorData.error || 'Registration failed');
        }
        return true;
    },

    // --- USER DATA (Requires Token) ---
    getUserLibrary: async () => {
        const token = api.getToken();
        if (!token) return [];
        const res = await fetch(`${API_BASE}/user/library`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed');
        return await res.json();
    },

    getUserHistory: async () => {
        const token = api.getToken();
        if (!token) return [];
        const res = await fetch(`${API_BASE}/user/history`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed');
        return await res.json();
    },

    toggleBookmark: async (mangaId) => {
        const token = api.getToken();
        if (!token) return;
        await fetch(`${API_BASE}/user/library/toggle`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ mangaId })
        });
    },

    updateHistory: async (mangaId, chapter) => {
        const token = api.getToken();
        if (!token) return;
        await fetch(`${API_BASE}/user/history`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ mangaId, chapter })
        });
    },

    // --- 📊 STATS (VIEWS & RATINGS) ---
    incrementView: async (mangaId) => {
        try {
            await fetch(`${API_BASE}/manga/${mangaId}/view`, { method: 'POST' });
        } catch (e) { console.error('Failed to increment view', e); }
    },

    rateManga: async (mangaId, rating) => {
        const token = api.getToken();
        if (!token) throw new Error("Please login to rate");

        const res = await fetch(`${API_BASE}/manga/${mangaId}/rate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ rating })
        });

        if (res.status === 401 || res.status === 403) {
            throw new Error("Session expired. Please login again.");
        }
        if (!res.ok) throw new Error(await res.text());
        return await res.json();
    },

    // --- 💬 COMMENTS ---
    getComments: async (mangaId, chapter = null) => {
        const userId = api.getToken() ? (JSON.parse(atob(api.getToken().split('.')[1])).id) : 0;
        let url = `${API_BASE}/comments/${mangaId}?userId=${userId}`;
        if (chapter) url += `&chapter=${chapter}`;

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error("Failed to fetch comments");
            return await res.json();
        } catch (e) { console.error(e); return []; }
    },

    postComment: async (data) => {
        const token = api.getToken();
        if (!token) throw new Error("Please login to comment");

        const res = await fetch(`${API_BASE}/comments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(data)
        });

        if (!res.ok) throw new Error("Failed to post");
        return await res.json();
    },

    deleteComment: async (commentId) => {
        const token = api.getToken();
        if (!token) throw new Error("Unauthorized");

        await fetch(`${API_BASE}/comments/${commentId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
    },

    voteComment: async (commentId, value) => {
        const token = api.getToken();
        if (!token) throw new Error("Please login to vote");

        await fetch(`${API_BASE}/comments/${commentId}/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ value })
        });
    },

    // --- 😃 REACTIONS ---
    getReactions: async (mangaId, chapter = null) => {
        const userId = api.getToken() ? (JSON.parse(atob(api.getToken().split('.')[1])).id) : 0;
        let url = `${API_BASE}/reactions/${mangaId}?userId=${userId}`;
        if (chapter) url += `&chapter=${chapter}`;

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error("Failed to fetch reactions");
            return await res.json();
        } catch (e) {
            console.error(e);
            return [];
        }
    },

    toggleReaction: async (mangaId, chapter, reactionType) => {
        const token = api.getToken();
        if (!token) throw new Error("Please login to react");

        const res = await fetch(`${API_BASE}/reactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ mangaId, chapter, reactionType })
        });

        if (!res.ok) throw new Error("Failed to toggle reaction");
        return await res.json();
    }
};
