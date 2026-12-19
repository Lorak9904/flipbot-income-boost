import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { NavbarLogin, NavbarSignup, AddItemButton } from '@/components/ui/button-presets';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Menu, X, CreditCard, Lightbulb, DollarSign, Package, Link2, BookOpen, Video, HelpCircle, MoreHorizontal, BarChart3 } from 'lucide-react';
import UserMenu from './UserMenu';
import { useAuth } from '@/contexts/AuthContext';
import { useCredits } from '@/hooks/useCredits';
import { motion, AnimatePresence } from 'framer-motion';
import {
  getTranslations,
  toggleLanguage,
  getCurrentLanguage,
  getLocalizedPathForLanguage,
} from './language-utils';
import { navbarTranslations } from './navbar-translations';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { data: credits } = useCredits();
  const t = getTranslations(navbarTranslations);
  const lang = getCurrentLanguage();
  const localized = (path: string) => getLocalizedPathForLanguage(path, lang);
  // Show TARGET language flag (if current is PL, show GB for switching to EN)
  const flagCode = lang === 'pl' ? 'GB' : 'PL';

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname, location.search]);

  const primaryNavItems = [
    { name: t.howItWorks, path: localized('/how-it-works'), icon: Lightbulb },
    { name: t.pricing, path: localized('/pricing'), icon: DollarSign },
    { name: t.successStories, path: localized('/success-stories'), icon: BookOpen },
  ];

  const resourceItems = [
    { name: t.guide, path: localized('/automated-reselling-platform-guide'), icon: BookOpen },
    { name: t.tutorials, path: localized('/articles'), icon: Video },
    { name: t.faq, path: localized('/faq'), icon: HelpCircle },
  ];
  
  const accountNavItems = isAuthenticated
    ? [
        { name: t.myItems, path: localized('/user/items'), icon: Package },
        { name: t.stats, path: localized('/user/statistics'), icon: BarChart3 },
        { name: t.connectAccounts, path: localized('/connect-accounts'), icon: Link2 },
      ]
    : [];

  const navItems = [...primaryNavItems, ...accountNavItems];

  const isActive = (path: string) => location.pathname === path;

  // Mobile link class (text always visible)
  const linkClass = (path: string) =>
    `relative flex min-h-11 items-center px-2 py-1 text-sm transition-colors ${
      isActive(path)
        ? 'text-terracotta font-semibold'
        : 'text-neutral-300 hover:text-white'
    }`;

  return (
    <nav
      className="sticky top-0 z-50 border-b border-white/10 bg-header text-inverse"
      onKeyDown={event => {
        if (event.defaultPrevented || event.key !== 'Escape' || !isOpen) return;
        setIsOpen(false);
        menuToggle.current?.focus();
      }}
    >
      {/* Subtle top glow for enhanced visual appeal */}
      
      <div className="mx-auto flex h-14 w-full max-w-[1680px] items-center justify-between gap-4 px-4 max-sm:px-[18px] xl:h-[68px] xl:justify-start xl:gap-6">
        <Link to={localized('/')} className="flex shrink-0 items-center gap-2 rounded-sm text-[21px] font-bold text-inverse focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta md:text-2xl">
          <img src="/brand/folded-palm.svg" alt="" width="36" height="31" className="h-auto w-[29px] md:w-9" />
          <span>FlipIt</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-1 whitespace-nowrap xl:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.name}
                to={item.path}
                aria-current={active ? 'page' : undefined}
                className={`group relative ${isAuthenticated && primaryNavItems.includes(item) ? 'hidden min-[1664px]:flex' : 'flex'} items-center gap-2 rounded-md px-2 py-2 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracotta aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-2 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-terracotta`}
              >
                {Icon && (
                  <Icon 
                  className={`h-4 w-4 transition-colors ${
                      active ? 'text-inverse' : 'text-neutral-300 group-hover:text-white'
                    }`} 
                  />
                )}
                <span 
                  className={`text-sm font-medium transition-colors ${
                    active 
                      ? 'font-semibold text-inverse'
                      : 'text-neutral-300 group-hover:text-white'
                  }`}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="group relative flex items-center gap-2 px-3 py-2 h-auto text-neutral-300 hover:text-white hover:bg-neutral-800/50"
              >
                <MoreHorizontal className="h-4 w-4 transition-colors group-hover:text-white" />
                <span className="text-sm font-medium">
                  {t.resources}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-border bg-popover text-popover-foreground">
              {(isAuthenticated ? [...primaryNavItems, ...resourceItems] : resourceItems).map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <DropdownMenuItem asChild key={item.name}>
                    <Link
                      to={item.path}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-2 text-foreground aria-[current=page]:text-clay ${primaryNavItems.includes(item) ? 'min-[1664px]:hidden' : ''}`}
                    >
                      {Icon && <Icon className="h-4 w-4" />}
                      {item.name}
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Right side: Credits + Language toggle + Auth/User */}
        <div className="ml-auto hidden items-center gap-2 whitespace-nowrap xl:flex">
          {/* Credits Widget - Only for authenticated users */}
          {isAuthenticated && credits && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link 
                    to={localized('/settings')}
                    className="flex h-10 items-center gap-1.5 px-3 rounded-full bg-neutral-800/50 border border-neutral-700 hover:border-cyan-400/30 hover:bg-neutral-800/80 transition-all group"
                  >
                    <CreditCard className="h-4 w-4 text-terracotta" />
                    <span className="text-sm font-medium text-neutral-200 group-hover:text-white">
                      {credits.publish_remaining === null ? '\u221e' : credits.publish_remaining}
                    </span>
                    <span className="text-xs text-neutral-400">
                      {credits.publish_remaining === null
                        ? t.unlimitedListings
                        : t.remainingListings(credits.publish_remaining)}
                    </span>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="bg-neutral-900 border-neutral-700">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-neutral-400">{t.publishCredits}</span>
                      <span className="font-medium text-terracotta">
                        {credits.publish_remaining === null ? '∞' : credits.publish_remaining} / {credits.publish_limit === null ? '∞' : credits.publish_limit}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-neutral-400">{t.imageCredits}</span>
                      <span className="font-medium text-fuchsia-400">
                        {credits.image_remaining === null ? '∞' : credits.image_remaining} / {credits.image_limit === null ? '∞' : credits.image_limit}
                      </span>
                    </div>
                    <div className="pt-1 border-t border-neutral-700 text-neutral-500">
                      {t.creditDetails}
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          
          {/* Language Toggle Button */}
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="h-10 rounded-full text-neutral-300 hover:text-white hover:bg-neutral-800/50 flex items-center gap-1 px-3"
            title={t.switchLanguage}
          >
            <a
              href={getLocalizedPathForLanguage(location.pathname, lang === 'pl' ? 'en' : 'pl')}
              hrefLang={lang === 'pl' ? 'en' : 'pl'}
              onClick={event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                void toggleLanguage();
              }}
            >
              <img src={`/flags/${flagCode.toLowerCase()}.svg`} alt="" width="24" height="16" className="h-4 w-6 rounded-sm object-cover" />
              {t.languageToggle}
            </a>
          </Button>
          
          {isAuthenticated ? (
            <>
              <AddItemButton asChild sizeVariant="md" className="text-sm leading-tight rounded-full">
                <Link to={localized('/add-item')}>{t.addItem}</Link>
              </AddItemButton>
              <UserMenu />
            </>
          ) : (
            <>
              <NavbarLogin asChild>
                <Link to={localized('/login')}>{t.login}</Link>
              </NavbarLogin>
              <NavbarSignup asChild>
                <Link to={localized('/login?register=1')}>{t.signup}</Link>
              </NavbarSignup>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          {!isAuthenticated && (
            <NavbarSignup asChild>
              <Link to={localized('/login?register=1')}>{t.signup}</Link>
            </NavbarSignup>
          )}
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-neutral-800/50"
            onClick={() => setIsOpen((v) => !v)}
            aria-label={t.toggleMenu}
            aria-expanded={isOpen}
            aria-controls="mobile-navigation"
            ref={menuToggle}
          >
            {isOpen ? <X className="h-6 w-6 text-white" /> : <Menu className="h-6 w-6 text-white" />}
          </button>
        </div>
      </div>

      {/* Mobile menu - Enhanced background */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="border-t border-white/5 bg-header xl:hidden"
            id="mobile-navigation"
          >
            <div className="flex max-h-[calc(100dvh-3.5rem)] flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-4">
              {/* Mobile Credits Widget */}
              {isAuthenticated && credits && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link 
                        to={localized('/settings')}
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-neutral-800/50 border border-neutral-700 hover:border-cyan-400/30 hover:bg-neutral-800/80 transition-all mb-2"
                      >
                        <CreditCard className="h-4 w-4 text-terracotta" />
                        <div className="flex-1">
                          <span className="text-sm font-medium text-neutral-200">
                            {credits.publish_remaining === null ? '∞' : credits.publish_remaining}
                          </span>
                          <span className="text-xs text-neutral-400 ml-1">
                            {t.publishCreditsShort}
                          </span>
                        </div>
                        <span className="text-xs text-neutral-500">{t.manage} →</span>
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="bg-neutral-900 border-neutral-700">
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-neutral-400">{t.publishCredits}</span>
                          <span className="font-medium text-terracotta">
                            {credits.publish_remaining === null ? '∞' : credits.publish_remaining} / {credits.publish_limit === null ? '∞' : credits.publish_limit}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-neutral-400">{t.imageCredits}</span>
                          <span className="font-medium text-fuchsia-400">
                            {credits.image_remaining === null ? '∞' : credits.image_remaining} / {credits.image_limit === null ? '∞' : credits.image_limit}
                          </span>
                        </div>
                        <div className="pt-1 border-t border-neutral-700 text-neutral-500">
                          {t.tapForDetails}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={linkClass(item.path)}
                    aria-current={isActive(item.path) ? 'page' : undefined}
                    onClick={() => setIsOpen(false)}
                  >
                    <span className="flex items-center gap-2">
                      {Icon && <Icon className="h-4 w-4" />}
                      {item.name}
                    </span>
                  </Link>
                );
              })}
              <div className="pt-1">
                <p className="text-xs uppercase tracking-[0.25em] text-neutral-500 px-1 mb-2">{t.resources}</p>
                <div className="flex flex-col gap-2">
                  {resourceItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.name}
                        to={item.path}
                        className={linkClass(item.path)}
                        aria-current={isActive(item.path) ? 'page' : undefined}
                        onClick={() => setIsOpen(false)}
                      >
                        <span className="flex items-center gap-2">
                          {Icon && <Icon className="h-4 w-4" />}
                          {item.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
              
              {/* Mobile Language Toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  toggleLanguage();
                  setIsOpen(false);
                }}
                className="min-h-11 text-neutral-300 hover:text-white hover:bg-neutral-800/50 flex items-center gap-2 justify-start w-full"
              >
                <img src={`/flags/${flagCode.toLowerCase()}.svg`} alt="" width="24" height="16" className="h-4 w-6 rounded-sm object-cover" />
                {t.languageToggle}
              </Button>
              
              <div className="mt-4 flex flex-col gap-2">
                {isAuthenticated ? (
                  <>
                    <AddItemButton asChild sizeVariant="md" className="w-full justify-center text-sm leading-tight rounded-full">
                      <Link to={localized('/add-item')} onClick={() => setIsOpen(false)}>{t.addItem}</Link>
                    </AddItemButton>
                    <UserMenu />
                  </>
                ) : (
                  <>
                    <NavbarLogin asChild className="w-full">
                      <Link to={localized('/login')} onClick={() => setIsOpen(false)}>{t.login}</Link>
                    </NavbarLogin>
                    <NavbarSignup asChild className="w-full">
                      <Link to={localized('/login?register=1')} onClick={() => setIsOpen(false)}>{t.signup}</Link>
                    </NavbarSignup>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
