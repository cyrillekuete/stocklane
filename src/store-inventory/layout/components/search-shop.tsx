import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Clock,
  Package,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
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
import {
  useCategories,
  useCustomers,
  useOrders,
  useProducts,
} from '@/store-inventory/hooks/use-inventory';
import { useWarehouses } from '@/store-inventory/hooks/use-warehouses';

const RECENT_KEY = 'stocklane-recent-searches';
const MAX_RECENT = 6;
const MAX_SUGGESTIONS = 6;

type SearchType = 'product' | 'customer' | 'order' | 'category' | 'warehouse' | 'recent' | 'suggestion';

interface RecentItem {
  query: string;
  ts: number;
}

function loadRecents(): RecentItem[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecents(items: RecentItem[]) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, MAX_RECENT)));
}

/** Simple relevance scoring: exact > startsWith > token match > includes */
function scoreMatch(text: string, query: string): number {
  if (!query.trim()) return 0;
  const t = text.toLowerCase();
  const q = query.toLowerCase().trim();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((tok) => t.includes(tok))) return 50;

  // Character subsequence (basic fuzzy)
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  if (qi === q.length) return 30;

  return 0;
}

function bestScore(fields: (string | undefined | null)[], query: string): number {
  return Math.max(0, ...fields.map((f) => scoreMatch(f ?? '', query)));
}

export function SearchShop() {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState<RecentItem[]>(() => loadRecents());

  const { data: products = [] } = useProducts();
  const { data: customers = [] } = useCustomers();
  const { data: orders = [] } = useOrders();
  const { data: categories = [] } = useCategories();
  const { data: warehouses = [] } = useWarehouses();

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

  useEffect(() => {
    saveRecents(recents);
  }, [recents]);

  const addRecent = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setRecents((prev) => {
      const filtered = prev.filter((r) => r.query.toLowerCase() !== trimmed.toLowerCase());
      return [{ query: trimmed, ts: Date.now() }, ...filtered].slice(0, MAX_RECENT);
    });
  };

  // Autocomplete suggestions: unique terms that match the current query
  const suggestions = useMemo(() => {
    if (!query.trim() || query.trim().length < 1) return [];
    const q = query.toLowerCase().trim();
    const candidates = new Map<string, number>(); // term -> score

    const add = (term: string | undefined | null) => {
      if (!term) return;
      const clean = term.trim();
      if (clean.length < 2) return;
      const lower = clean.toLowerCase();
      if (!lower.includes(q) && !lower.startsWith(q)) return;
      const score = lower.startsWith(q) ? 100 : lower.includes(q) ? 60 : 0;
      if (score === 0) return;
      const prev = candidates.get(clean) ?? 0;
      if (score > prev) candidates.set(clean, score);
    };

    products.forEach((p) => {
      add(p.productInfo.title);
      add(p.productInfo.label);
      add(p.barcode);
    });
    customers.forEach((c) => {
      add(c.customerInfo.title);
      add(c.customerInfo.label);
    });
    orders.forEach((o) => {
      add(o.order);
      add(o.customer);
    });
    categories.forEach((c) => {
      add(c.productInfo.title);
      add(c.productInfo.label);
    });
    warehouses.forEach((w) => {
      add(w.name);
      add(w.code);
    });

    return [...candidates.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, MAX_SUGGESTIONS)
      .map(([term]) => term);
  }, [query, products, customers, orders, categories, warehouses]);

  const filteredProducts = useMemo(() => {
    if (!query.trim()) return products.slice(0, 4);
    return products
      .map((p) => ({
        item: p,
        score: bestScore(
          [p.productInfo.title, p.productInfo.label, p.barcode, p.category, p.description],
          query,
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.item);
  }, [products, query]);

  const filteredCustomers = useMemo(() => {
    if (!query.trim()) return customers.slice(0, 4);
    return customers
      .map((c) => ({
        item: c,
        score: bestScore(
          [c.customerInfo.title, c.customerInfo.label, c.company, c.phone],
          query,
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.item);
  }, [customers, query]);

  const filteredOrders = useMemo(() => {
    if (!query.trim()) return orders.slice(0, 4);
    return orders
      .map((o) => ({
        item: o,
        score: bestScore([o.order, o.customer, o.category], query),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.item);
  }, [orders, query]);

  const filteredCategories = useMemo(() => {
    if (!query.trim()) return categories.slice(0, 4);
    return categories
      .map((c) => ({
        item: c,
        score: bestScore([c.productInfo.title, c.productInfo.label, c.description], query),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);
  }, [categories, query]);

  const filteredWarehouses = useMemo(() => {
    if (!query.trim()) return warehouses.slice(0, 4);
    return warehouses
      .map((w) => ({
        item: w,
        score: bestScore([w.name, w.code, w.city, w.country], query),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);
  }, [warehouses, query]);

  const handleSelect = (type: SearchType, id?: string, recentQuery?: string) => {
    if (type === 'recent' && recentQuery) {
      setQuery(recentQuery);
      return;
    }
    if (type === 'suggestion' && recentQuery) {
      setQuery(recentQuery);
      return;
    }

    if (query.trim()) addRecent(query);

    setOpen(false);
    setQuery('');

    if (type === 'product' && id) {
      navigate(`/store-inventory/product-details?id=${id}`);
    } else if (type === 'customer' && id) {
      navigate(`/store-inventory/customer-list-details?id=${id}`);
    } else if (type === 'order' && id) {
      navigate(`/store-inventory/order-details?id=${id}`);
    } else if (type === 'category') {
      navigate('/store-inventory/category-list');
    } else if (type === 'warehouse') {
      navigate('/store-inventory/warehouses');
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

  const hasResults =
    filteredProducts.length > 0 ||
    filteredCustomers.length > 0 ||
    filteredOrders.length > 0 ||
    filteredCategories.length > 0 ||
    filteredWarehouses.length > 0;

  return (
    <>
      {trigger}

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder={t('Search products, customers, orders, categories, warehouses...')}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {!query.trim() && recents.length > 0 && (
            <CommandGroup heading={t('Recent searches')}>
              {recents.map((r) => (
                <CommandItem
                  key={r.query}
                  value={`recent-${r.query}`}
                  onSelect={() => handleSelect('recent', undefined, r.query)}
                >
                  <Clock className="mr-2 size-4 text-muted-foreground" />
                  <span>{r.query}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {query.trim() && suggestions.length > 0 && (
            <CommandGroup heading={t('Suggestions')}>
              {suggestions.map((s) => (
                <CommandItem
                  key={s}
                  value={`suggestion-${s}`}
                  onSelect={() => handleSelect('suggestion', undefined, s)}
                >
                  <Sparkles className="mr-2 size-4 text-primary" />
                  <span>{s}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {query.trim() && !hasResults && suggestions.length === 0 && (
            <CommandEmpty>{t('No results found.')}</CommandEmpty>
          )}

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

          {filteredCategories.length > 0 && (
            <CommandGroup heading={t('Categories')}>
              {filteredCategories.map((category) => (
                <CommandItem
                  key={category.id}
                  value={`category-${category.id}-${category.productInfo.title}`}
                  onSelect={() => handleSelect('category', category.id)}
                >
                  <Tag className="mr-2 size-4" />
                  <div className="flex flex-col">
                    <span>{category.productInfo.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {category.productInfo.label} · {category.productsQty} products
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {filteredWarehouses.length > 0 && (
            <CommandGroup heading={t('Warehouses')}>
              {filteredWarehouses.map((warehouse) => (
                <CommandItem
                  key={warehouse.id}
                  value={`warehouse-${warehouse.id}-${warehouse.name}`}
                  onSelect={() => handleSelect('warehouse', warehouse.id)}
                >
                  <Building2 className="mr-2 size-4" />
                  <div className="flex flex-col">
                    <span>{warehouse.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {warehouse.code}
                      {warehouse.city ? ` · ${warehouse.city}` : ''}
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
