import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Search, ShoppingCart, User } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { useT } from '@/i18n/use-t';
import { useCustomers, useOrders, useProducts } from '@/store-inventory/hooks/use-inventory';

export function SearchShop() {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const { data: products = [] } = useProducts();
  const { data: customers = [] } = useCustomers();
  const { data: orders = [] } = useOrders();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredProducts = useMemo(() => {
    if (!query.trim()) return products.slice(0, 5);
    const q = query.toLowerCase();
    return products
      .filter(
        (p) =>
          p.productInfo.title.toLowerCase().includes(q) ||
          p.productInfo.label.toLowerCase().includes(q) ||
          (p.barcode ?? '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [products, query]);

  const filteredCustomers = useMemo(() => {
    if (!query.trim()) return customers.slice(0, 5);
    const q = query.toLowerCase();
    return customers
      .filter(
        (c) =>
          c.customerInfo.title.toLowerCase().includes(q) ||
          c.customerInfo.label.toLowerCase().includes(q) ||
          (c.company ?? '').toLowerCase().includes(q) ||
          (c.phone ?? '').toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [customers, query]);

  const filteredOrders = useMemo(() => {
    if (!query.trim()) return orders.slice(0, 5);
    const q = query.toLowerCase();
    return orders
      .filter(
        (o) =>
          o.order.toLowerCase().includes(q) ||
          o.customer.toLowerCase().includes(q) ||
          o.category.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [orders, query]);

  const handleSelect = (type: 'product' | 'customer' | 'order', id: string) => {
    setOpen(false);
    setQuery('');
    if (type === 'product') {
      navigate(`/store-inventory/product-details?id=${id}`);
    } else if (type === 'customer') {
      navigate(`/store-inventory/customer-list-details?id=${id}`);
    } else {
      navigate(`/store-inventory/order-details?id=${id}`);
    }
  };

  const trigger = isMobile ? (
    <Button
      variant="ghost"
      shape="circle"
      className="size-9 hover:bg-primary/10 hover:[&_svg]:text-primary"
      onClick={() => setOpen(true)}
    >
      <Search className="size-4.5!" />
    </Button>
  ) : (
    <div
      className="relative lg:w-[280px] cursor-pointer"
      onClick={() => setOpen(true)}
    >
      <Search className="size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-2 pointer-events-none" />
      <Input
        type="text"
        className="px-7 cursor-pointer"
        placeholder={t('Search shop')}
        readOnly
      />
      <Kbd
        className="absolute top-1/2 -translate-y-1/2 end-2 gap-1 pointer-events-none"
        variant="outline"
        size="sm"
      >
        ⌘ K
      </Kbd>
    </div>
  );

  return (
    <>
      {trigger}

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder={t('Search products, customers, orders...')}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>{t('No results found.')}</CommandEmpty>

          {filteredProducts.length > 0 && (
            <CommandGroup heading={t('Products')}>
              {filteredProducts.map((product) => (
                <CommandItem
                  key={product.id}
                  value={`product-${product.id}-${product.productInfo.title}`}
                  onSelect={() => handleSelect('product', product.id)}
                >
                  <Package className="mr-2 size-4" />
                  <div className="flex flex-col">
                    <span>{product.productInfo.title}</span>
                    <span className="text-xs text-muted-foreground">
                      SKU: {product.productInfo.label} · {product.category}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {filteredCustomers.length > 0 && (
            <CommandGroup heading={t('Customers')}>
              {filteredCustomers.map((customer) => (
                <CommandItem
                  key={customer.id}
                  value={`customer-${customer.id}-${customer.customerInfo.title}`}
                  onSelect={() => handleSelect('customer', customer.id)}
                >
                  <User className="mr-2 size-4" />
                  <div className="flex flex-col">
                    <span>{customer.customerInfo.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {customer.customerInfo.label}
                      {customer.company ? ` · ${customer.company}` : ''}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {filteredOrders.length > 0 && (
            <CommandGroup heading={t('Orders')}>
              {filteredOrders.map((order) => (
                <CommandItem
                  key={order.id}
                  value={`order-${order.id}-${order.order}`}
                  onSelect={() => handleSelect('order', order.id)}
                >
                  <ShoppingCart className="mr-2 size-4" />
                  <div className="flex flex-col">
                    <span>{order.order}</span>
                    <span className="text-xs text-muted-foreground">
                      {order.customer} · {order.total}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
