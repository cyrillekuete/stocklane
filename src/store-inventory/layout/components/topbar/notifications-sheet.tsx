import { ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownUp,
  Package,
  Settings,
  ShoppingCart,
  UserPlus,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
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
import { useCustomers, useOrders, useProducts } from '@/store-inventory/hooks/use-inventory';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  type AppNotification,
} from '@/store-inventory/hooks/use-notifications';

interface UiNotification {
  id: string;
  type: string;
  title: string;
  description: string;
  time: string;
  href: string;
  icon: 'alert' | 'package' | 'cart' | 'movement' | 'customer';
  read: boolean;
}

export function NotificationsSheet({ trigger }: { trigger: ReactNode }) {
  const t = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const { data: tableNotifications = [], isLoading } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const { data: products = [] } = useProducts();
  const { data: orders = [] } = useOrders();
  const { data: customers = [] } = useCustomers();

  // Derived fallback / enrichment sources
  const derived = useMemo<UiNotification[]>(() => {
    const items: UiNotification[] = [];

    products
      .filter((p) => p.needsAction && !p.deletedAt)
      .slice(0, 5)
      .forEach((p) => {
        items.push({
          id: `derived-low-stock-${p.id}`,
          type: 'low-stock',
          title: p.productInfo.title,
          description: t('Low stock — needs attention'),
          time: 'Now',
          href: `/store-inventory/product-details?id=${p.id}`,
          icon: 'alert',
          read: false,
        });
      });

    orders.slice(0, 4).forEach((o) => {
      items.push({
        id: `derived-order-${o.id}`,
        type: 'order',
        title: o.order,
        description: `${t('New order')} · ${o.customer}`,
        time: o.date || 'Recently',
        href: `/store-inventory/order-details?id=${o.id}`,
        icon: 'cart',
        read: false,
      });
    });

    // Recent customer activity (newest first by created if available)
    customers.slice(0, 3).forEach((c) => {
      items.push({
        id: `derived-customer-${c.id}`,
        type: 'customer',
        title: c.customerInfo.title,
        description: t('Customer activity'),
        time: 'Recently',
        href: `/store-inventory/customer-list-details?id=${c.id}`,
        icon: 'customer',
        read: false,
      });
    });

    return items;
  }, [products, orders, customers, t]);

  const notifications = useMemo<UiNotification[]>(() => {
    if (tableNotifications.length > 0) {
      return tableNotifications.map((n: AppNotification) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        description: n.description ?? '',
        time: formatDistanceToNow(new Date(n.created_at), { addSuffix: true }),
        href: n.href ?? '#',
        icon: (n.icon as UiNotification['icon']) || 'package',
        read: n.read,
      }));
    }
    return derived;
  }, [tableNotifications, derived]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleClick = (n: UiNotification) => {
    if (!n.read && tableNotifications.length > 0) {
      markRead.mutate(n.id);
    }
    setOpen(false);
    if (n.href && n.href !== '#') navigate(n.href);
  };

  const handleMarkAll = () => {
    if (tableNotifications.length > 0) {
      markAll.mutate();
    }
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

  const iconFor = (icon: UiNotification['icon']) => {
    if (icon === 'alert') return <AlertTriangle className="size-4" />;
    if (icon === 'cart') return <ShoppingCart className="size-4" />;
    if (icon === 'movement') return <ArrowDownUp className="size-4" />;
    if (icon === 'customer') return <UserPlus className="size-4" />;
    return <Package className="size-4" />;
  };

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
          {isLoading && tableNotifications.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">{t('Loading...')}</div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
              <Package className="size-10 mb-3 opacity-40" />
              <p className="text-sm">{t('No notifications')}</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClick(item)}
                  className={cn(
                    'w-full flex items-start gap-3 px-5 py-4 text-start hover:bg-muted/40 transition-colors',
                    !item.read && 'bg-primary/5',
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
                    {iconFor(item.icon)}
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="text-sm flex items-center gap-2">
                      <span
                        className={cn(
                          'font-semibold text-foreground truncate',
                          !item.read && 'font-bold',
                        )}
                      >
                        {item.title}
                      </span>
                      {!item.read && <span className="size-2 rounded-full bg-primary shrink-0" />}
                    </div>
                    <span className="text-sm text-muted-foreground">{item.description}</span>
                    <span className="text-xs text-muted-foreground">{item.time}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </SheetBody>

        <SheetFooter className="border-t border-border p-5 grid grid-cols-2 gap-2.5">
          <Button variant="outline" disabled={notifications.length === 0}>
            {t('Archive all')}
          </Button>
          <Button
            variant="outline"
            onClick={handleMarkAll}
            disabled={unreadCount === 0 || tableNotifications.length === 0}
          >
            {t('Mark all as read')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
