import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpDown,
    Check,
    ChevronDown,
    Package,
    Search,
    SlidersHorizontal,
    Star,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BuyerPage } from '@/components/buyer/buyer-page';
import { ProductCard } from '@/components/product/product-card';
import type { ProductCardProduct } from '@/components/product/product-card';
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton';
import { ProductGrid } from '@/components/product/product-grid';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    ModalChoice,
    ModalChoices,
    ModalHead,
} from '@/components/ui/modal-kit';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { index as searchIndex, input as searchInput } from '@/routes/search';

type SearchCategory = {
    id: number;
    name: string;
    slug: string;
    products_count: number;
};

type SearchFilters = {
    q: string;
    category: string;
    min_price: string;
    max_price: string;
    fulfillment: string;
    min_rating: string;
    discount: boolean;
    sort: string;
};

type SearchPaginator = {
    data: ProductCardProduct[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type SearchPageProps = {
    filters: SearchFilters;
    categories: SearchCategory[];
    products: SearchPaginator;
    recommendedProducts: ProductCardProduct[];
};

const QUICK_SORTS = [
    { value: 'relevance', label: 'Terkait' },
    { value: 'latest', label: 'Terbaru' },
    { value: 'best_selling', label: 'Terlaris' },
] as const;

const PRICE_RATING_SORTS = [
    { value: 'price_asc', label: 'Harga: Terendah' },
    { value: 'price_desc', label: 'Harga: Tertinggi' },
    { value: 'rating_desc', label: 'Rating Tertinggi' },
] as const;

const ALL_SORTS = [...QUICK_SORTS, ...PRICE_RATING_SORTS];

const PRICE_PRESETS = [
    { label: '< Rp10rb', min: '', max: '10000' },
    { label: 'Rp10rb - Rp50rb', min: '10000', max: '50000' },
    { label: '> Rp50rb', min: '50000', max: '' },
] as const;

export default function SearchIndex({
    filters,
    categories,
    products,
    recommendedProducts,
}: SearchPageProps) {
    const [sortOpen, setSortOpen] = useState(false);
    const [draftSort, setDraftSort] = useState<string>('relevance');
    const [minPriceInput, setMinPriceInput] = useState(filters.min_price);
    const [maxPriceInput, setMaxPriceInput] = useState(filters.max_price);
    const [syncedPrices, setSyncedPrices] = useState({
        min: filters.min_price,
        max: filters.max_price,
    });
    const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    if (
        syncedPrices.min !== filters.min_price ||
        syncedPrices.max !== filters.max_price
    ) {
        setSyncedPrices({ min: filters.min_price, max: filters.max_price });
        setMinPriceInput(filters.min_price);
        setMaxPriceInput(filters.max_price);
    }

    useEffect(() => {
        const stopStart = router.on('start', (event) => {
            if (event.detail.visit.url.pathname.startsWith('/search')) {
                setIsLoading(true);
            }
        });
        const stopFinish = router.on('finish', () => setIsLoading(false));

        return () => {
            stopStart();
            stopFinish();
        };
    }, []);

    const activeCategory = useMemo(
        () => categories.find((cat) => cat.slug === filters.category) ?? null,
        [categories, filters.category],
    );

    const activeFilterCount = useMemo(() => {
        let count = 0;

        if (filters.category) {
            count += 1;
        }

        if (filters.min_price || filters.max_price) {
            count += 1;
        }

        if (filters.fulfillment) {
            count += 1;
        }

        if (filters.min_rating) {
            count += 1;
        }

        if (filters.discount) {
            count += 1;
        }

        return count;
    }, [filters]);

    const buildQuery = (overrides: Partial<SearchFilters>, page?: number) => {
        const merged: SearchFilters = { ...filters, ...overrides };
        const query: Record<string, string | number> = {};

        if (merged.q.trim()) {
            query.q = merged.q.trim();
        }

        if (merged.category) {
            query.category = merged.category;
        }

        if (merged.min_price) {
            query.min_price = merged.min_price;
        }

        if (merged.max_price) {
            query.max_price = merged.max_price;
        }

        if (merged.fulfillment) {
            query.fulfillment = merged.fulfillment;
        }

        if (merged.min_rating) {
            query.min_rating = merged.min_rating;
        }

        if (merged.discount) {
            query.discount = 1;
        }

        if (merged.sort && merged.sort !== 'relevance') {
            query.sort = merged.sort;
        }

        if (page && page > 1) {
            query.page = page;
        }

        return query;
    };

    const applyFilters = (overrides: Partial<SearchFilters>) => {
        setMobileFilterOpen(false);
        router.visit(searchIndex({ query: buildQuery(overrides) }), {
            preserveScroll: true,
        });
    };

    const resetAllFilters = () => {
        setMinPriceInput('');
        setMaxPriceInput('');
        setMobileFilterOpen(false);
        router.visit(
            searchIndex({
                query: filters.q ? { q: filters.q } : undefined,
            }),
        );
    };

    const clearEverything = () => {
        setMinPriceInput('');
        setMaxPriceInput('');
        setMobileFilterOpen(false);
        router.visit(searchIndex());
    };

    const applyPriceRange = (event: React.FormEvent) => {
        event.preventDefault();
        applyFilters({
            min_price: minPriceInput.replace(/[^0-9]/g, ''),
            max_price: maxPriceInput.replace(/[^0-9]/g, ''),
        });
    };

    const pageHref = (page: number) =>
        searchIndex({ query: buildQuery({}, page) }).url;

    const filterPanelContent = (
        <div className="flex flex-col gap-5">
            {activeFilterCount > 0 && (
                <button
                    type="button"
                    onClick={resetAllFilters}
                    className="self-start text-xs font-bold text-brand hover:text-brand-strong"
                >
                    Reset filter ({activeFilterCount})
                </button>
            )}

            <FilterGroup title="Kategori">
                <FilterOption
                    selected={filters.category === ''}
                    onSelect={() => applyFilters({ category: '' })}
                    label="Semua kategori"
                />
                {categories.map((cat) => (
                    <FilterOption
                        key={cat.id}
                        selected={filters.category === cat.slug}
                        onSelect={() => applyFilters({ category: cat.slug })}
                        label={cat.name}
                        count={cat.products_count}
                    />
                ))}
            </FilterGroup>

            <FilterGroup title="Harga">
                <form
                    onSubmit={applyPriceRange}
                    className="flex flex-col gap-2"
                >
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <Label htmlFor="min-price" className="sr-only">
                                Harga minimum
                            </Label>
                            <Input
                                id="min-price"
                                inputMode="numeric"
                                placeholder="Rp min"
                                value={minPriceInput}
                                onChange={(e) =>
                                    setMinPriceInput(
                                        e.target.value.replace(/[^0-9]/g, ''),
                                    )
                                }
                                className="h-9 rounded-[12px] px-3 text-xs"
                            />
                        </div>
                        <div>
                            <Label htmlFor="max-price" className="sr-only">
                                Harga maksimum
                            </Label>
                            <Input
                                id="max-price"
                                inputMode="numeric"
                                placeholder="Rp maks"
                                value={maxPriceInput}
                                onChange={(e) =>
                                    setMaxPriceInput(
                                        e.target.value.replace(/[^0-9]/g, ''),
                                    )
                                }
                                className="h-9 rounded-[12px] px-3 text-xs"
                            />
                        </div>
                    </div>
                    <Button
                        type="submit"
                        size="sm"
                        variant="secondary"
                        className="w-full"
                    >
                        Terapkan harga
                    </Button>
                </form>
                <div className="flex flex-wrap gap-1.5">
                    {PRICE_PRESETS.map((preset) => {
                        const active =
                            filters.min_price === preset.min &&
                            filters.max_price === preset.max;

                        return (
                            <button
                                key={preset.label}
                                type="button"
                                onClick={() =>
                                    applyFilters({
                                        min_price: preset.min,
                                        max_price: preset.max,
                                    })
                                }
                                className={cn(
                                    'rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors',
                                    active
                                        ? 'bg-ink text-white'
                                        : 'bg-canvas text-ink hover:bg-line',
                                )}
                            >
                                {preset.label}
                            </button>
                        );
                    })}
                </div>
            </FilterGroup>

            <FilterGroup title="Tipe produk">
                {[
                    { value: '', label: 'Semua tipe' },
                    { value: 'ready_stock', label: 'Siap ambil' },
                    { value: 'pre_order', label: 'Pre-order' },
                ].map((opt) => (
                    <FilterOption
                        key={opt.value || 'all'}
                        selected={filters.fulfillment === opt.value}
                        onSelect={() =>
                            applyFilters({ fulfillment: opt.value })
                        }
                        label={opt.label}
                    />
                ))}
            </FilterGroup>

            <FilterGroup title="Rating">
                {[
                    { value: '', label: 'Semua rating' },
                    { value: '4', label: '4 bintang ke atas' },
                    { value: '3', label: '3 bintang ke atas' },
                ].map((opt) => (
                    <FilterOption
                        key={opt.value || 'all'}
                        selected={filters.min_rating === opt.value}
                        onSelect={() => applyFilters({ min_rating: opt.value })}
                        label={opt.label}
                        icon={
                            opt.value ? (
                                <Star
                                    className="size-3.5 fill-[#F59E0B] text-[#F59E0B]"
                                    aria-hidden="true"
                                />
                            ) : null
                        }
                    />
                ))}
            </FilterGroup>

            <FilterGroup title="Promo">
                <ToggleRow
                    label="Sedang diskon"
                    checked={filters.discount}
                    onChange={(checked) => applyFilters({ discount: checked })}
                />
            </FilterGroup>
        </div>
    );

    const activeChips: Array<{
        key: string;
        label: string;
        onClear: () => void;
    }> = [];

    if (filters.q) {
        activeChips.push({
            key: 'q',
            label: `Kata kunci: "${filters.q}"`,
            onClear: () => applyFilters({ q: '' }),
        });
    }

    if (activeCategory) {
        activeChips.push({
            key: 'category',
            label: `Kategori: ${activeCategory.name}`,
            onClear: () => applyFilters({ category: '' }),
        });
    }

    if (filters.min_price || filters.max_price) {
        const minLabel = filters.min_price
            ? formatRupiah(Number(filters.min_price))
            : 'Rp0';
        const maxLabel = filters.max_price
            ? formatRupiah(Number(filters.max_price))
            : 'Tanpa batas';
        activeChips.push({
            key: 'price',
            label: `Harga: ${minLabel} – ${maxLabel}`,
            onClear: () => applyFilters({ min_price: '', max_price: '' }),
        });
    }

    if (filters.fulfillment) {
        activeChips.push({
            key: 'fulfillment',
            label:
                filters.fulfillment === 'pre_order'
                    ? 'Pre-Order'
                    : 'Siap Ambil',
            onClear: () => applyFilters({ fulfillment: '' }),
        });
    }

    if (filters.min_rating) {
        activeChips.push({
            key: 'rating',
            label: `Rating ${filters.min_rating}★+`,
            onClear: () => applyFilters({ min_rating: '' }),
        });
    }

    if (filters.discount) {
        activeChips.push({
            key: 'discount',
            label: 'Sedang Diskon',
            onClear: () => applyFilters({ discount: false }),
        });
    }

    const headTitle = filters.q
        ? `Cari "${filters.q}"`
        : activeCategory
          ? activeCategory.name
          : 'Pencarian Produk';

    const sortLabel =
        ALL_SORTS.find((opt) => opt.value === (filters.sort || 'relevance'))
            ?.label ?? 'Terkait';

    const currentSort = filters.sort || 'relevance';

    const sortSelect = (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button
                        type="button"
                        aria-label="Urutkan hasil"
                        className="hidden h-11 shrink-0 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors outline-none hover:bg-line focus-visible:ring-2 focus-visible:ring-brand sm:inline-flex"
                    >
                        <ArrowUpDown
                            className="size-3.5 text-subtle"
                            aria-hidden="true"
                        />
                        Urutkan: {sortLabel}
                        <ChevronDown
                            className="size-3.5 text-subtle"
                            aria-hidden="true"
                        />
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                    {ALL_SORTS.map((opt) => {
                        const active = opt.value === currentSort;

                        return (
                            <DropdownMenuItem
                                key={opt.value}
                                aria-current={active ? 'true' : undefined}
                                className={cn(
                                    active &&
                                        'bg-canvas font-bold text-brand focus:text-brand',
                                )}
                                onSelect={() =>
                                    applyFilters({ sort: opt.value })
                                }
                            >
                                {active && <Check aria-hidden="true" />}
                                {opt.label}
                            </DropdownMenuItem>
                        );
                    })}
                </DropdownMenuContent>
            </DropdownMenu>
            <button
                type="button"
                onClick={() => {
                    setDraftSort(currentSort);
                    setSortOpen(true);
                }}
                className="inline-flex h-11 min-w-0 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand sm:hidden"
            >
                <ArrowUpDown
                    className="size-3.5 shrink-0 text-subtle"
                    aria-hidden="true"
                />
                <span className="truncate">{sortLabel}</span>
            </button>
            <Dialog open={sortOpen} onOpenChange={setSortOpen}>
                <DialogContent aria-describedby={undefined}>
                    <ModalHead icon={ArrowUpDown}>
                        <DialogTitle>Urutkan hasil</DialogTitle>
                    </ModalHead>
                    <ModalChoices>
                        {ALL_SORTS.map((opt) => (
                            <ModalChoice
                                key={opt.value}
                                name="mobile-sort"
                                value={opt.value}
                                checked={draftSort === opt.value}
                                onChange={setDraftSort}
                                title={opt.label}
                            />
                        ))}
                    </ModalChoices>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDraftSort('relevance')}
                        >
                            Reset
                        </Button>
                        <Button
                            type="button"
                            onClick={() => {
                                setSortOpen(false);
                                applyFilters({ sort: draftSort });
                            }}
                        >
                            Tampilkan {products.total} hasil
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );

    return (
        <>
            <Head title={headTitle} />

            <BuyerPage>
                {/* Mobile: back + active search field (design: Mobile Buyer Search Results) */}
                <div className="flex items-center gap-2 md:hidden">
                    <Link
                        href={home()}
                        aria-label="Kembali ke beranda"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-ink"
                    >
                        <ArrowLeft className="size-[18px]" aria-hidden="true" />
                    </Link>
                    <Link
                        href={searchInput({
                            query: filters.q ? { q: filters.q } : undefined,
                        })}
                        aria-label="Ubah kata kunci pencarian"
                        className={cn(
                            'flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border bg-white px-4 text-[13px]',
                            filters.q ? 'border-brand' : 'border-transparent',
                        )}
                    >
                        <Search
                            className="size-4 shrink-0 text-subtle"
                            aria-hidden="true"
                        />
                        <span
                            className={cn(
                                'truncate',
                                filters.q
                                    ? 'font-semibold text-ink'
                                    : 'font-medium text-subtle',
                            )}
                        >
                            {filters.q || 'Cari produk sekolah…'}
                        </span>
                    </Link>
                </div>

                <header className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1 sm:flex-1">
                        <h1 className="text-xl font-extrabold text-ink sm:text-[26px] sm:leading-tight">
                            {filters.q ? (
                                <>
                                    <span className="text-subtle">
                                        Hasil untuk{' '}
                                    </span>
                                    “{filters.q}”
                                </>
                            ) : (
                                (activeCategory?.name ?? 'Semua produk')
                            )}
                        </h1>
                        <p className="text-[13px] font-medium text-subtle sm:text-sm">
                            <span className="tabular-nums">
                                {products.total}
                            </span>{' '}
                            produk ditemukan · ambil di counter outlet
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Sheet
                            open={mobileFilterOpen}
                            onOpenChange={setMobileFilterOpen}
                        >
                            <SheetTrigger asChild>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    className="lg:hidden"
                                >
                                    <SlidersHorizontal
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    <span>Filter</span>
                                    {activeFilterCount > 0 && (
                                        <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-white">
                                            {activeFilterCount}
                                        </span>
                                    )}
                                </Button>
                            </SheetTrigger>
                            <SheetContent
                                side="left"
                                className="w-80 overflow-y-auto bg-white p-6"
                            >
                                <SheetHeader className="mb-2 p-0 text-left">
                                    <SheetTitle className="text-lg font-extrabold">
                                        Filter
                                    </SheetTitle>
                                    <SheetDescription>
                                        Saring hasil berdasarkan kategori,
                                        harga, dan rating.
                                    </SheetDescription>
                                </SheetHeader>
                                {filterPanelContent}
                            </SheetContent>
                        </Sheet>
                        {sortSelect}
                    </div>
                </header>

                {activeChips.length > 0 && (
                    <div className="scrollbar-hide -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                        {activeChips.map((chip) => (
                            <button
                                key={chip.key}
                                type="button"
                                onClick={chip.onClear}
                                aria-label={`Hapus filter ${chip.label}`}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink py-[7px] pr-2.5 pl-3.5 text-xs font-bold text-white transition-colors hover:bg-[#1E293B]"
                            >
                                <span>{chip.label}</span>
                                <X className="size-3" aria-hidden="true" />
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={clearEverything}
                            className="shrink-0 px-1 text-xs font-bold text-brand hover:text-brand-strong"
                        >
                            Hapus semua
                        </button>
                    </div>
                )}

                <div className="flex items-start gap-[18px]">
                    <aside
                        aria-label="Filter pencarian"
                        className="sticky top-28 hidden w-[250px] shrink-0 rounded-[32px] bg-white p-[22px] lg:block"
                    >
                        {filterPanelContent}
                    </aside>

                    <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                        {isLoading ? (
                            <ProductGridSkeleton count={8} />
                        ) : products.data.length === 0 ? (
                            <div className="flex flex-col gap-6">
                                <WorkspaceEmptyState
                                    icon={Package}
                                    title={
                                        filters.q
                                            ? `Tidak ada hasil untuk “${filters.q}”`
                                            : 'Produk tidak ditemukan'
                                    }
                                    description="Coba kata kunci yang lebih umum atau kurangi filter yang sedang aktif."
                                    action={{
                                        label: 'Reset pencarian',
                                        onClick: clearEverything,
                                    }}
                                />
                                {recommendedProducts.length > 0 && (
                                    <section className="flex flex-col gap-3">
                                        <h2 className="text-base font-extrabold text-ink">
                                            Populer di semua outlet
                                        </h2>
                                        <ProductGrid className="xl:grid-cols-4">
                                            {recommendedProducts.map(
                                                (product) => (
                                                    <ProductCard
                                                        key={product.id}
                                                        product={product}
                                                    />
                                                ),
                                            )}
                                        </ProductGrid>
                                    </section>
                                )}
                            </div>
                        ) : (
                            <>
                                <ProductGrid className="xl:grid-cols-4">
                                    {products.data.map((product, index) => (
                                        <ProductCard
                                            key={product.id}
                                            product={product}
                                            priority={index < 4}
                                        />
                                    ))}
                                </ProductGrid>
                                <WorkspacePagination
                                    prevUrl={
                                        products.current_page > 1
                                            ? pageHref(
                                                  products.current_page - 1,
                                              )
                                            : null
                                    }
                                    nextUrl={
                                        products.current_page <
                                        products.last_page
                                            ? pageHref(
                                                  products.current_page + 1,
                                              )
                                            : null
                                    }
                                    currentPage={products.current_page}
                                    lastPage={products.last_page}
                                    from={products.from}
                                    to={products.to}
                                    total={products.total}
                                    itemLabel="produk"
                                />
                            </>
                        )}
                    </div>
                </div>
            </BuyerPage>
        </>
    );
}

function FilterGroup({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-2.5 text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                {title}
            </legend>
            {children}
        </fieldset>
    );
}

function FilterOption({
    selected,
    onSelect,
    label,
    count,
    icon,
}: {
    selected: boolean;
    onSelect: () => void;
    label: string;
    count?: number;
    icon?: React.ReactNode;
}) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={onSelect}
            className="group flex w-full items-center gap-2.5 rounded-[8px] text-left text-[13px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
            <span
                aria-hidden="true"
                className={cn(
                    'flex size-[18px] shrink-0 items-center justify-center rounded-[6px] border transition-colors',
                    selected
                        ? 'border-brand bg-brand text-white'
                        : 'border-[#CBD5E1] bg-white group-hover:border-subtle',
                )}
            >
                {selected && <Check className="size-3" strokeWidth={3} />}
            </span>
            {icon}
            <span
                className={cn(
                    'min-w-0 flex-1 truncate',
                    selected ? 'font-bold text-ink' : 'font-medium text-ink',
                )}
            >
                {label}
            </span>
            {count !== undefined && (
                <span className="shrink-0 text-xs font-medium text-subtle tabular-nums">
                    {count}
                </span>
            )}
        </button>
    );
}

function ToggleRow({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className="flex w-full items-center gap-2.5 rounded-[8px] text-left focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
            <span className="flex-1 text-[13px] font-semibold text-ink">
                {label}
            </span>
            <span
                aria-hidden="true"
                className={cn(
                    'flex h-6 w-10 shrink-0 items-center rounded-full p-[3px] transition-colors',
                    checked ? 'justify-end bg-brand' : 'justify-start bg-line',
                )}
            >
                <span className="size-[18px] rounded-full bg-white" />
            </span>
        </button>
    );
}
