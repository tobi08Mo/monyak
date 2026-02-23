import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Search, ShoppingBag, MessageCircle, User, Wallet, Package, Settings, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/hooks/useCart';
import { useIsMobile } from '@/hooks/use-mobile';
import { useState } from 'react';
import { cn } from '@/lib/utils';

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
  const cartCount = getCartItemCount();

  if (!isMobile) return null;

  const isActive = (path: string) => location.pathname === path;

  const items = [
    {
      icon: Home,
      label: 'Shop',
      action: () => navigate('/marketplace'),
      active: isActive('/marketplace'),
    },
    {
      icon: Search,
      label: 'Suche',
      action: onSearchClick || (() => {}),
      active: false,
    },
    {
      icon: ShoppingBag,
      label: 'Warenkorb',
      action: onCartClick || (() => {}),
      active: false,
      badge: cartCount,
    },
    {
      icon: MessageCircle,
      label: 'Chat',
      action: onMessagesClick || (() => {}),
      active: false,
      badge: unreadMessages,
    },
    {
      icon: User,
      label: 'Profil',
      action: () => navigate('/settings'),
      active: isActive('/settings'),
    },
  ];

  return (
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
              <span className="absolute top-1 right-1/2 translate-x-3 -translate-y-0 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full h-4 min-w-4 flex items-center justify-center px-1">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </nav>
  );
}
