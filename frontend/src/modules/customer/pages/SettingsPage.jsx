import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Lock, User, Globe, ChevronRight, ToggleLeft, ToggleRight, LogOut, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { customerApi } from '../services/customerApi';
import { useAuth } from '@core/context/AuthContext';
import { useTranslation } from '@core/context/LanguageContext';

const SettingsPage = () => {
    const navigate = useNavigate();
    const { isAuthenticated, logout } = useAuth();
    const { language, setLanguage, languages } = useTranslation();
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [savingPrefs, setSavingPrefs] = useState(false);
    const [isLangExpanded, setIsLangExpanded] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (!isAuthenticated) return;
        let active = true;
        customerApi
            .getNotificationPreferences()
            .then((res) => {
                if (!active) return;
                const prefs = res?.data?.result ?? res?.data?.data ?? res?.data;
                if (prefs && typeof prefs === 'object') {
                    setNotificationsEnabled(
                        Boolean(prefs.orderUpdates || prefs.deliveryUpdates || prefs.promotions)
                    );
                }
            })
            .catch(() => {
                // Keep default visual state if preferences fail to load
            });
        return () => {
            active = false;
        };
    }, [isAuthenticated]);

    const handleToggleNotifications = async () => {
        if (savingPrefs) return;
        const nextValue = !notificationsEnabled;
        setNotificationsEnabled(nextValue);
        setSavingPrefs(true);
        try {
            await customerApi.updateNotificationPreferences({
                orderUpdates: nextValue,
                deliveryUpdates: nextValue,
                promotions: nextValue,
            });
            toast.success(nextValue ? 'Notifications enabled' : 'Notifications disabled');
        } catch (error) {
            setNotificationsEnabled(!nextValue);
            toast.error(error?.response?.data?.message || 'Failed to update notification preferences');
        } finally {
            setSavingPrefs(false);
        }
    };

    const handleDeleteAccount = async () => {
        setIsDeleting(true);
        try {
            await customerApi.deleteAccount();
            toast.success('Account deleted successfully.');
            setShowDeleteModal(false);
            logout();
        } catch (error) {
            toast.error(error?.response?.data?.message || 'Failed to delete account');
            setIsDeleting(false);
        }
    };

    const activeLanguage = languages.find((l) => l.code === language);

    return (
        <div className="min-h-screen bg-white pb-24 font-sans">
            {/* Header */}
            <div className="bg-gradient-to-br from-primary to-[#149d29] px-5 pt-10 pb-20 relative z-10 rounded-b-[2.5rem] shadow-lg overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-16 -mt-32 pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/5 rounded-full blur-2xl -ml-10 -mb-10 pointer-events-none" />
                <h1 className="text-3xl font-black text-white tracking-tight relative z-10">Settings</h1>
                <p className="text-brand-50 text-sm font-medium mt-1 relative z-10">Configure your app preferences</p>
            </div>

            <div className="max-w-2xl mx-auto px-4 -mt-10 relative z-20 space-y-6">

                {/* General Section */}
                <div className="bg-white rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                    <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">General</h3>
                    </div>
                    <div className="divide-y divide-slate-50">
                        <SettingItem
                            icon={Bell}
                            label="Notifications"
                            hasToggle
                            toggleValue={notificationsEnabled}
                            onClick={handleToggleNotifications}
                        />
                        <div>
                            <SettingItem
                                icon={Globe}
                                label="Language"
                                value={activeLanguage?.name || 'English'}
                                onClick={() => setIsLangExpanded((prev) => !prev)}
                            />
                            {isLangExpanded && (
                                <div className="bg-slate-50/60 border-t border-slate-100 divide-y divide-slate-100">
                                    {languages.map((lang) => (
                                        <button
                                            key={lang.code}
                                            type="button"
                                            onClick={() => {
                                                setLanguage(lang.code);
                                                setIsLangExpanded(false);
                                            }}
                                            className="w-full px-6 py-3 flex items-center justify-between text-left hover:bg-slate-100/70 transition-colors"
                                        >
                                            <span className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                                <span>{lang.flag}</span>
                                                <span>{lang.name}</span>
                                            </span>
                                            {language === lang.code && (
                                                <span className="w-2 h-2 rounded-full bg-primary" />
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Security Section */}
                <div className="bg-white rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                    <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Security</h3>
                    </div>
                    <div className="divide-y divide-slate-50">
                        <SettingItem
                            icon={Lock}
                            label="Change Password"
                            onClick={() => toast.info('Your account uses OTP sign-in — no password is required.')}
                        />
                        <SettingItem
                            icon={User}
                            label="Privacy Settings"
                            onClick={() => navigate('/privacy')}
                        />
                    </div>
                </div>

                {/* Danger Zone */}
                <div className="bg-white rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                    <div className="p-4">
                        <button
                            type="button"
                            onClick={() => setShowDeleteModal(true)}
                            className="w-full py-4 text-red-600 font-bold bg-red-50 rounded-2xl flex items-center justify-center gap-2 hover:bg-red-100 transition-colors"
                        >
                            <LogOut size={20} /> Delete Account
                        </button>
                    </div>
                </div>

            </div>

            {showDeleteModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
                    <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl relative">
                        <div className="w-12 h-12 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                            <AlertTriangle size={24} />
                        </div>
                        <h3 className="text-xl font-black text-slate-900 text-center mb-2">Delete Account?</h3>
                        <p className="text-sm font-medium text-slate-500 text-center mb-6">
                            Are you sure you want to delete your account? This action cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setShowDeleteModal(false)}
                                className="flex-1 py-3.5 rounded-2xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleDeleteAccount}
                                className="flex-1 py-3.5 rounded-2xl bg-red-500 text-white font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-500/30 disabled:opacity-50"
                            >
                                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const SettingItem = ({ icon: Icon, label, value, hasToggle, toggleValue = true, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="w-full px-6 py-5 flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors text-left"
    >
        <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                <Icon size={20} />
            </div>
            <span className="font-bold text-slate-800 text-base">{label}</span>
        </div>

        <div className="flex items-center gap-2">
            {value && <span className="text-slate-400 text-sm font-medium">{value}</span>}
            {hasToggle ? (
                toggleValue ? (
                    <ToggleRight size={32} className="text-primary fill-current" />
                ) : (
                    <ToggleLeft size={32} className="text-slate-300" />
                )
            ) : (
                <ChevronRight size={20} className="text-slate-300" />
            )}
        </div>
    </button>
);

export default SettingsPage;

