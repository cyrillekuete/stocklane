import { ReactNode, useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Package, Settings, ShoppingCart } from 'lucide-react';
import { useT } from '@/i18n/use-t';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useOrders, useProducts } from '@/store-inventory/hooks/use-inventory';
import { formatDistanceToNow } from 'date-fns';

const READ_KEY = 'stocklane-notifications-read';

interface Notification {
  id: string;
  type: 'low-stock' | 'order';
  title: string;
  description: string;
  time: string;
  href: string;
  icon: 'alert' | 'package' | 'cart';
}

function loadReadIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>) {
  localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
}

export function NotificationsSheet({ trigger }: { trigger: ReactNode }) {
  const t = useT();
  const navigate = useNavigate();
  const { data: products = [] } = useProducts();
  const { data: orders = [] } = useOrders();
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadIds());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    saveReadIds(readIds);
  }, [readIds]);

  const notifications = useMemo<Notification[]>(() => {
    const items: Notification[] = [];

    // Low stock alerts
    products
      .filter((p) => p.needsAction && !p.deletedAt)
      .slice(0, 6)
      .forEach((p) => {
        items.push({
          id: `low-stock-${p.id}`,
          type: 'low-stock',
          title: p.productInfo.title,
          description: t('Low stock — needs attention'),
          time: 'Now',
          href: `/store-inventory/product-details?id=${p.id}`,
          icon: 'alert',
        });
      });

    // Recent orders (most recent first if we have created dates; otherwise take first few)
    const recentOrders = [...orders].slice(0, 5);
    recentOrders.forEach((o) => {
      items.push({
        id: `order-${o.id}`,
        type: 'order',
        title: o.order,
        description: `${t('New order')} · ${o.customer}`,
        time: o.date || 'Recently',
        href: `/store-inventory/order-details?id=${o.id}`,
        icon: 'cart',
      });
    });

    return items;
  }, [products, orders, t]);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  const markAsRead = (id: string) => {
    setReadIds((prev) => new Set(prev).add(id));
  };

  const markAllAsRead = () => {
    setReadIds(new Set(notifications.map((n) => n.id)));
  };

  const handleClick = (n: Notification) => {
    markAsRead(n.id);
    setOpen(false);
    navigate(n.href);
  };

  const enhancedTrigger = (
    <div className="relative">
      {trigger}
      {unreadCount > 0 && (
        <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{enhancedTrigger}</SheetTrigger>
      <SheetContent className="p-0 gap-0 sm:w-[440px] sm:max-w-none inset-5 start-auto h-auto rounded-lg [&_[data-slot=sheet-close]]:top-4.5 [&_[data-slot=sheet-close]]:end-5">
        <SheetHeader className="mb-0">
          <div className="flex items-center justify-between p-3 border-b border-border">
            <SheetTitle>
              {t('Notifications')}
              {unreadCount > 0 && (
                <span className="ms-2 text-xs font-normal text-muted-foreground">
                  ({unreadCount} {t('unread')})
                </span>
              )}
            </SheetTitle>
            <Button variant="ghost" mode="icon" size="sm">
              <Settings className="size-4!" />
            </Button>
          </div>
        </SheetHeader>

        <SheetBody className="scrollable-y-auto grow p-0">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
              <Package className="size-10 mb-3 opacity-40" />
              <p className="text-sm">{t('No notifications')}</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {notifications.map((item) => {
                const isRead = readIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleClick(item)}
                    className={cn(
                      'w-full flex items-start gap-3 px-5 py-4 text-start hover:bg-muted/40 transition-colors',
                      !isRead && 'bg-primary/5',
                    )}
                  >
                    <div
                      className={cn(
                        'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full',
                        item.icon === 'alert'
                          ? 'bg-destructive/10 text-destructive'
                          : 'bg-primary/10 text-primary',
                      )}
                    >
                      {item.icon === 'alert' ? (
                        <AlertTriangle className="size-4" />
                      ) : item.icon === 'cart' ? (
                        <ShoppingCart className="size-4" />
                      ) : (
                        <Package className="size-4" />
                      )}
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="text-sm flex items-center gap-2">
                        <span className={cn('font-semibold text-foreground truncate', !isRead && 'font-bold')}>
                          {item.title}
                        </span>
                        {!isRead && (
                          <span className="size-2 rounded-full bg-primary shrink-0" />
                        )}
                      </div>
                      <span className="text-sm text-muted-foreground">{item.description}</span>
                      <span className="text-xs text-muted-foreground">{item.time}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </SheetBody>

        <SheetFooter className="border-t border-border p-5 grid grid-cols-2 gap-2.5">
          <Button variant="outline" disabled={notifications.length === 0}>
            {t('Archive all')}
          </Button>
          <Button
            variant="outline"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            {t('Mark all as read')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
