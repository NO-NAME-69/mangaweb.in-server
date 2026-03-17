import React from 'react';
import { User } from 'lucide-react';

const Profile = () => (
    <div className="animate-fade-in flex flex-col items-center justify-center min-h-[70vh] px-4">
        <div className="bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-gray-100 dark:border-zinc-800 w-full max-w-md text-center">
            <div className="w-24 h-24 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6">
                <User className="w-12 h-12 text-gray-400 dark:text-gray-500" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Welcome Guest</h2>
            <p className="text-gray-500 dark:text-gray-400 mb-8 text-sm">Log in to sync your library across devices and unlock premium features.</p>

            <div className="space-y-4">
                <button className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-2">
                    Log In
                </button>
                <button className="w-full py-3 bg-transparent border-2 border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all active:scale-95">
                    Create Account
                </button>
            </div>

            <div className="mt-8 flex justify-center gap-6 text-gray-400">
                <span className="text-xs cursor-pointer hover:text-orange-500 transition-colors">Privacy Policy</span>
                <span className="text-xs cursor-pointer hover:text-orange-500 transition-colors">Terms of Service</span>
            </div>
        </div>
    </div>
);

export default Profile;
