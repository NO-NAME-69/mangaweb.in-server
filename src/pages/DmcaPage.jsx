import React from 'react';
import { Shield, Mail, ArrowLeft, AlertCircle } from 'lucide-react';

const DmcaPage = ({ navigate }) => {
    return (
        <div className="animate-fade-in max-w-4xl mx-auto px-4 py-12">
            {/* Back Button */}
            <button
                onClick={() => navigate('home')}
                className="flex items-center gap-2 text-orange-600 hover:text-orange-700 mb-8 transition-colors"
            >
                <ArrowLeft className="w-4 h-4" />
                <span className="font-medium">Back to Home</span>
            </button>

            {/* Header */}
            <div className="text-center mb-12">
                <div className="flex justify-center mb-4">
                    <div className="p-4 bg-orange-100 dark:bg-orange-900/20 rounded-full">
                        <Shield className="w-12 h-12 text-orange-600" />
                    </div>
                </div>
                <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">Digital Millennium Copyright Act</h1>
                <h2 className="text-2xl font-bold text-orange-600 dark:text-orange-500">DMCA NOTICE</h2>
            </div>

            {/* Content */}
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-8 space-y-6">

                {/* Main Notice */}
                <div className="text-gray-700 dark:text-gray-300 leading-relaxed space-y-4">
                    <p>
                        <strong>https://mangaweb.in/</strong> respects the intellectual property of others.
                        https://mangaweb.in/ takes matters of Intellectual property very seriously and is committed
                        to meeting the needs of content owners while helping them manage the publication of their content online.
                    </p>

                    <div className="bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-900/30 rounded-xl p-4">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-orange-600 mt-0.5 shrink-0" />
                            <p className="text-sm">
                                <strong>The books' files, which are under copyright protection, are NOT PUBLISHED on the website.</strong> We are not supporting digital piracy.
                                Our task is to make the users familiar with the world literature novelties and to retain copyright.
                                The books' fragments on our website are added by users, for the enjoyment of other users and not for
                                the purpose of commercial benefit. We have no opportunity to control them constantly; thus, if you
                                consider that some fragments violate the author's right, contact us.
                            </p>
                        </div>
                    </div>

                    <p>
                        If you believe that your copyrighted work has been copied in a way that constitutes copyright
                        infringement and is accessible on this site, you may notify our copyright agent, as set forth
                        in the Digital Millennium Copyright Act of 1998 (DMCA).
                    </p>
                </div>

                {/* Requirements */}
                <div className="border-t border-gray-200 dark:border-zinc-800 pt-6">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                        Required Information for DMCA Complaint
                    </h3>
                    <p className="text-gray-700 dark:text-gray-300 mb-4">
                        For your complaint to be valid under the DMCA, you must provide the following information:
                    </p>

                    <ul className="space-y-3 text-gray-700 dark:text-gray-300">
                        <li className="flex gap-3">
                            <span className="text-orange-600 font-bold shrink-0">•</span>
                            <span>A physical or electronic signature of a person authorized to act on behalf of the copyright owner</span>
                        </li>
                        <li className="flex gap-3">
                            <span className="text-orange-600 font-bold shrink-0">•</span>
                            <span>Identification of the copyrighted work claimed to have been infringed</span>
                        </li>
                        <li className="flex gap-3">
                            <span className="text-orange-600 font-bold shrink-0">•</span>
                            <div>
                                <p>Identification of the material that is claimed to be infringing or to be the subject of the infringing activity and that is to be removed.</p>
                                <p className="text-sm text-orange-600 dark:text-orange-500 mt-2">
                                    <strong>Note:</strong> We will not accept links to only search results, as they do not identify any item that may link to material infringing your work and copyright.
                                    You must identify individual items in the search results that you wish us to remove. If you send a link to another page, please describe which materials are under copyright protection.
                                </p>
                            </div>
                        </li>
                        <li className="flex gap-3">
                            <span className="text-orange-600 font-bold shrink-0">•</span>
                            <span>Information reasonably sufficient to permit the service provider to contact the complaining party, such as an address, telephone number, and, if available, an electronic mail address</span>
                        </li>
                        <li className="flex gap-3">
                            <span className="text-orange-600 font-bold shrink-0">•</span>
                            <span>A statement that the complaining party "in good faith believes that use of the material in the manner complained of is not authorized by the copyright owner, its agent, or law"</span>
                        </li>
                        <li className="flex gap-3">
                            <span className="text-orange-600 font-bold shrink-0">•</span>
                            <span>A statement that the "information in the notification is accurate", and "under penalty of perjury, the complaining party is authorized to act on behalf of the owner of an exclusive right that is allegedly infringed"</span>
                        </li>
                    </ul>
                </div>

                {/* Contact */}
                <div className="border-t border-gray-200 dark:border-zinc-800 pt-6">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Contact Our Copyright Agent</h3>
                    <div className="bg-gray-50 dark:bg-zinc-800 rounded-xl p-6">
                        <div className="flex items-center gap-3 mb-2">
                            <Mail className="w-5 h-5 text-orange-600" />
                            <span className="font-bold text-gray-900 dark:text-white">DMCA Agent Email:</span>
                        </div>
                        <a
                            href="mailto:dmca@mangaweb.com"
                            className="text-lg text-orange-600 hover:text-orange-700 dark:text-orange-500 dark:hover:text-orange-400 font-medium transition-colors"
                        >
                            dmca@mangaweb.com
                        </a>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-4">
                            We will respond to valid DMCA notices and take appropriate action.
                        </p>
                    </div>
                </div>

            </div>

            {/* Footer Note */}
            <div className="mt-8 text-center text-sm text-gray-500 dark:text-gray-400">
                Last Updated: February 2024
            </div>
        </div>
    );
};

export default DmcaPage;
