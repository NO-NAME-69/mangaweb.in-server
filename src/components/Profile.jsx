import React, { useState } from 'react';
import { User, LogOut, AlertCircle } from 'lucide-react';
import { api } from '../api';

const Profile = ({ user, onLogin, onLogout }) => {
    const [isLogin, setIsLogin] = useState(true);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            if (isLogin) {
                const data = await api.login(username, password);
                onLogin(data);
            } else {
                await api.register(username, password);
                setIsLogin(true);
                alert("Account created! Please log in.");
            }
        } catch (err) { setError(err.message); }
    };

    if (user) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh]">
                <div className="w-24 h-24 bg-orange-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4">
                    <User className="w-12 h-12 text-orange-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Hi, {user.username}!</h2>
                <p className="text-gray-500 mb-6">Your library is syncing.</p>
                <button onClick={onLogout} className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center gap-2 transition-colors">
                    <LogOut className="w-4 h-4" /> Logout
                </button>
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-center min-h-[70vh] px-4 animate-fade-in">
            <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-gray-100 dark:border-zinc-800 w-full max-w-md">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6 text-center">
                    {isLogin ? 'Welcome Back' : 'Create Account'}
                </h2>
                {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-lg mb-4 flex items-start gap-3 animate-fade-in">
                        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <p className="font-semibold text-sm">Error</p>
                            <p className="text-sm mt-0.5">{error}</p>
                        </div>
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="text"
                        placeholder="Username"
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        className="w-full p-3 rounded-lg bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-orange-500"
                        required
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="w-full p-3 rounded-lg bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-orange-500"
                        required
                    />
                    <button
                        type="submit"
                        className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl transition-all shadow-md active:scale-95"
                    >
                        {isLogin ? 'Log In' : 'Sign Up'}
                    </button>
                </form>
                <p className="text-center mt-6 text-sm text-gray-500">
                    {isLogin ? "Don't have an account?" : "Already have an account?"}
                    <button onClick={() => setIsLogin(!isLogin)} className="ml-1 text-orange-500 font-bold hover:underline">
                        {isLogin ? 'Sign Up' : 'Log In'}
                    </button>
                </p>
            </div>
        </div>
    );
};

export default Profile;