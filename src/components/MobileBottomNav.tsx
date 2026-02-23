import { useNavigate, useLocation } from 'react-router-dom';
import { Store, Search, ShoppingBag, MessageSquareText, CircleUserRound, DoorOpen, Bolt, WalletCards, Receipt, Megaphone, LayoutDashboard, ShieldHalf } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';

interface MobileBottomNavProps {
  onSearchClick?: () => void;
  onMessagesClick?: () => void;
  onCartClick?: () => void;
  unreadMessages?: number;
  orderUpdates?: number;
}

export function MobileBottomNav({
  onSearchClick,
  onMessagesClick,
  onCartClick,
  unreadMessages = 0,
  orderUpdates = 0,
}: MobileBottomNavProps) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const location = useLocation();
  const { getCartItemCount } = useCart();
  const { signOut, profile } = useAuth();
  const { t } = useLanguage();
  const cartCount = getCartItemCount();
  const [profileOpen, setProfileOpen] = useState(false);

  if (!isMobile) return null;

  const isActive = (path: string) => location.pathname === path;

  const handleSignOut = async () => {
    setProfileOpen(false);
    await signOut();
  };

  const items = [
    {
      icon: Store,
      label: t('nav.shop'),
      action: () => navigate('/marketplace'),
      active: isActive('/marketplace'),
    },
    {
      icon: Search,
      label: t('nav.search'),
      action: onSearchClick || (() => {}),
      active: false,
    },
    {
      icon: ShoppingBag,
      label: t('nav.cart'),
      action: onCartClick || (() => {}),
      active: false,
      badge: cartCount,
    },
    {
      icon: MessageSquareText,
      label: t('nav.chat'),
      action: onMessagesClick || (() => {}),
      active: false,
      badge: unreadMessages,
    },
    {
      icon: CircleUserRound,
      label: t('nav.profile'),
      action: () => setProfileOpen(true),
      active: false,
    },
  ];

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50 safe-area-bottom">
        <div className="grid grid-cols-5 h-14">
          {items.map((item) => (
            <button
              key={item.label}
              onClick={item.action}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[10px] relative",
                item.active
                  ? "text-primary font-bold"
                  : "text-muted-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 && (
                <span className="absolute top-1 right-1/2 translate-x-3 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full h-4 min-w-4 flex items-center justify-center px-1">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* Profile Menu Sheet */}
      <Sheet open={profileOpen} onOpenChange={setProfileOpen}>
        <SheetContent side="bottom" className="rounded-t-lg">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-left">{profile?.username || t('nav.profile')}</SheetTitle>
          </SheetHeader>
          <div className="space-y-1 pb-4">
            <Button variant="ghost" className="w-full justify-start gap-3 h-11" onClick={() => { setProfileOpen(false); navigate('/settings'); }}>
              <Bolt className="h-4 w-4" /> {t('nav.settings')}
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-3 h-11" onClick={() => { setProfileOpen(false); navigate('/wallet'); }}>
              <WalletCards className="h-4 w-4" /> {t('nav.wallet')}
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-3 h-11" onClick={() => { setProfileOpen(false); navigate('/orders'); }}>
              <Receipt className="h-4 w-4" /> {t('nav.orders')}
            </Button>
            <Button variant="ghost" className="w-full justify-start gap-3 h-11" onClick={() => { setProfileOpen(false); navigate('/reports'); }}>
              <Megaphone className="h-4 w-4" /> {t('nav.reports')}
            </Button>
            {(profile?.role === 'seller' || profile?.role === 'admin') && (
              <Button variant="ghost" className="w-full justify-start gap-3 h-11" onClick={() => { setProfileOpen(false); navigate('/seller'); }}>
                <LayoutDashboard className="h-4 w-4" /> {t('nav.seller')}
              </Button>
            )}
            {profile?.role === 'admin' && (
              <Button variant="ghost" className="w-full justify-start gap-3 h-11" onClick={() => { setProfileOpen(false); navigate('/admin'); }}>
                <ShieldHalf className="h-4 w-4" /> {t('nav.admin')}
              </Button>
            )}
            <div className="border-t border-border my-2" />
            <Button variant="ghost" className="w-full justify-start gap-3 h-11 text-destructive hover:text-destructive" onClick={handleSignOut}>
              <DoorOpen className="h-4 w-4" /> {t('nav.signOut')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
