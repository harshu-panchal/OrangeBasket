import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Twitter, Instagram, Youtube, Mail, MapPin, Phone } from 'lucide-react';
import Logo from '@/assets/Logo.png';
import { useSettings } from '@core/context/SettingsContext';

const Footer = () => {
    const { settings } = useSettings();
    const [logoFailed, setLogoFailed] = useState(false);
    const logoUrl = settings?.logoUrl || Logo;
    const appName = settings?.appName || 'App';
    const primaryColor = settings?.primaryColor || 'var(--primary)';

    return (
        <footer className="relative bg-[#051108] pt-16 pb-10 mt-14 text-slate-300 md:bg-gradient-to-br md:from-brand-700 md:via-brand-800 md:to-brand-900 md:pt-24 md:pb-12 md:mt-20 overflow-hidden">
            {/* Subtle Texture/Glow Overlay */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-20">
                <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-30 blur-[150px]" style={{ backgroundColor: primaryColor }} />
                <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full opacity-20 blur-[150px]" style={{ backgroundColor: primaryColor }} />
            </div>

            {/* Top Curved Divider */}
            <div className="absolute top-[-1px] left-0 w-full overflow-hidden leading-[0]">
                <svg className="relative block w-[calc(100%+1.3px)] h-[24px] md:h-[48px]" data-name="Layer 1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none">
                    <path d="M0,0 Q600,120 1200,0 V0 H0 Z" className="fill-white"></path>
                </svg>
            </div>

            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-[50px] z-10 relative">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10 md:gap-12">

                    {/* Brand Info */}
                    <div className="space-y-4 md:space-y-6">
                        <div className="flex items-center">
                            {!logoFailed && logoUrl ? (
                                <img
                                    src={logoUrl}
                                    alt={`${appName} Logo`}
                                    loading="lazy"
                                    onError={() => setLogoFailed(true)}
                                    className="h-12 md:h-14 w-auto object-contain"
                                />
                            ) : (
                                <span className="text-2xl font-black tracking-tight text-white">{appName}</span>
                            )}
                        </div>
                        <p className="text-sm leading-relaxed md:text-base md:leading-relaxed text-white/90 md:max-w-xs font-medium">
                            Your daily dose of fresh, organic, and healthy products delivered straight to your door. Freshness guaranteed.
                        </p>
                        <div className="flex gap-3">
                            {settings?.facebook && <a href={settings.facebook} aria-label="Facebook" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-white/10 text-white rounded-full transition-all active:scale-95 hover:bg-white/20"><Facebook size={18} /></a>}
                            {settings?.twitter && <a href={settings.twitter} aria-label="Twitter" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-white/10 text-white rounded-full transition-all active:scale-95 hover:bg-white/20"><Twitter size={18} /></a>}
                            {settings?.instagram && <a href={settings.instagram} aria-label="Instagram" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-white/10 text-white rounded-full transition-all active:scale-95 hover:bg-white/20"><Instagram size={18} /></a>}
                            {settings?.youtube && <a href={settings.youtube} aria-label="YouTube" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-white/10 text-white rounded-full transition-all active:scale-95 hover:bg-white/20"><Youtube size={18} /></a>}
                        </div>
                    </div>

                    {/* Quick Links */}
                    <div className="md:pt-2">
                        <h3 className="text-white font-bold text-lg mb-4 md:text-lg md:font-black md:uppercase md:tracking-wider md:mb-6 flex items-center gap-2">
                            <span className="h-1 w-4 hidden md:block" style={{ backgroundColor: primaryColor }}></span> Quick Links
                        </h3>
                        <ul className="space-y-2.5 md:space-y-3">
                            <li><Link to="/" className="hover:text-brand-300 transition-colors text-sm md:text-base md:font-semibold flex items-center group text-white"><span className="hidden md:block w-0 h-px bg-white group-hover:w-4 group-hover:mr-2 transition-all"></span>Home</Link></li>
                            <li><Link to="/orders" className="hover:text-brand-300 transition-colors text-sm md:text-base md:font-semibold flex items-center group text-white"><span className="hidden md:block w-0 h-px bg-white group-hover:w-4 group-hover:mr-2 transition-all"></span>Orders</Link></li>
                            <li><Link to="/wishlist" className="hover:text-brand-300 transition-colors text-sm md:text-base md:font-semibold flex items-center group text-white"><span className="hidden md:block w-0 h-px bg-white group-hover:w-4 group-hover:mr-2 transition-all"></span>Wishlist & Likes</Link></li>
                            <li><Link to="/profile" className="hover:text-brand-300 transition-colors text-sm md:text-base md:font-semibold flex items-center group text-white"><span className="hidden md:block w-0 h-px bg-white group-hover:w-4 group-hover:mr-2 transition-all"></span>Profile</Link></li>
                            <li><Link to="/checkout" className="hover:text-brand-300 transition-colors text-sm md:text-base md:font-semibold flex items-center group text-white"><span className="hidden md:block w-0 h-px bg-white group-hover:w-4 group-hover:mr-2 transition-all"></span>Cart</Link></li>
                        </ul>
                    </div>

                    {/* Contact Info */}
                    <div className="md:pt-2">
                        <h3 className="text-white font-bold text-lg mb-4 md:text-lg md:font-black md:uppercase md:tracking-wider md:mb-6 flex items-center gap-2">
                            <span className="h-1 w-4 hidden md:block" style={{ backgroundColor: primaryColor }}></span> Contact Us
                        </h3>
                        <ul className="space-y-4">
                            <li className="flex items-start gap-3 md:gap-4 group">
                                <div className="hidden md:flex h-10 w-10 rounded-xl bg-white/10 items-center justify-center text-white transition-all shrink-0"><MapPin size={18} /></div>
                                <MapPin className="mt-0.5 shrink-0 md:hidden" size={18} style={{ color: primaryColor }} />
                                <span className="text-sm md:text-base text-white/95 md:pt-1.5 font-medium break-words min-w-0">{settings?.address || '—'}</span>
                            </li>
                            <li className="flex items-center gap-3 md:gap-4 group">
                                <div className="hidden md:flex h-10 w-10 rounded-xl bg-white/10 items-center justify-center text-white transition-all shrink-0"><Phone size={18} /></div>
                                <Phone className="shrink-0 md:hidden" size={18} style={{ color: primaryColor }} />
                                <span className="text-sm md:text-base text-white/95 font-medium break-all min-w-0">{settings?.supportPhone || '—'}</span>
                            </li>
                            <li className="flex items-center gap-3 md:gap-4 group">
                                <div className="hidden md:flex h-10 w-10 rounded-xl bg-white/10 items-center justify-center text-white transition-all shrink-0"><Mail size={18} /></div>
                                <Mail className="shrink-0 md:hidden" size={18} style={{ color: primaryColor }} />
                                <span className="text-sm md:text-base text-white/95 font-medium break-all min-w-0">{settings?.supportEmail || '—'}</span>
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="border-t border-white/10 mt-10 pt-6 text-center text-sm md:flex md:justify-between md:items-center md:text-left md:mt-16 md:pt-8">
                    <p className="text-sm text-white/70">&copy; {new Date().getFullYear()} {appName}. All rights reserved.</p>
                    <div className="flex flex-wrap gap-6 justify-center md:justify-end mt-4 md:mt-0 md:gap-8">
                        <Link to="/privacy" className="hover:text-brand-300 text-sm text-white/70 transition-colors">Privacy Policy</Link>
                        <Link to="/terms" className="hover:text-brand-300 text-sm text-white/70 transition-colors">Terms of Service</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;


