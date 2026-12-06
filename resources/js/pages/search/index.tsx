import { Head, Link, router } from '@inertiajs/react';
import {
    ChevronRight,
    Package,
    Search,
    SlidersHorizontal,
    Star,
    Tag,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ProductCard } from '@/components/product/product-card';
import type { ProductCardProduct } from '@/components/product/product-card';
import { ProductGridSkeleton } from '@/components/product/product-card-skeleton';
import { ProductGrid } from '@/components/product/product-grid';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
        <div className="space-y-5">
            <div className="flex items-center justify-between">
                <h2 className="font-heading text-sm font-bold tracking-wide text-[#111827] uppercase">
                    Filter Produk
                </h2>
                {activeFilterCount > 0 && (
                    <button
                        type="button"
                        onClick={resetAllFilters}
                        className="text-xs font-semibold text-[#0059B8] hover:underline"
                    >
                        Reset ({activeFilterCount})
                    </button>
                )}
            </div>

            {/* Kategori */}
            <div className="space-y-2 border-t border-[#F3F1EC] pt-4">
                <h3 className="text-xs font-bold tracking-wide text-[#57534E] uppercase">
                    Kategori
                </h3>
                <div className="space-y-1">
                    <button
                        type="button"
                        onClick={() => applyFilters({ category: '' })}
                        className={cn(
                            'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                            filters.category === ''
                                ? 'bg-[#EDF4FC] font-semibold text-[#004999]'
                                : 'text-[#374151] hover:bg-[#FAF9F6]',
                        )}
                    >
                        <span>Semua Kategori</span>
                    </button>
                    {categories.map((cat) => {
                        const selected = filters.category === cat.slug;

                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() =>
                                    applyFilters({ category: cat.slug })
                                }
                                className={cn(
                                    'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                                    selected
                                        ? 'bg-[#EDF4FC] font-semibold text-[#004999]'
                                        : 'text-[#374151] hover:bg-[#FAF9F6]',
                                )}
                            >
                                <span className="truncate">{cat.name}</span>
                                <span className="shrink-0 text-xs text-[#57534E] tabular-nums">
                                    {cat.products_count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Batas Harga */}
            <div className="space-y-2.5 border-t border-[#F3F1EC] pt-4">
                <h3 className="text-xs font-bold tracking-wide text-[#57534E] uppercase">
                    Batas Harga
                </h3>
                <form onSubmit={applyPriceRange} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <Label htmlFor="min-price" className="sr-only">
                                Harga minimum
                            </Label>
                            <Input
                                id="min-price"
                                inputMode="numeric"
                                placeholder="Rp Min"
                                value={minPriceInput}
                                onChange={(e) =>
                                    setMinPriceInput(
                                        e.target.value.replace(/[^0-9]/g, ''),
                                    )
                                }
                                className="h-9 border-[#E6E2D8] bg-[#FAF9F6] text-xs"
                            />
                        </div>
                        <div>
                            <Label htmlFor="max-price" className="sr-only">
                                Harga maksimum
                            </Label>
                            <Input
                                id="max-price"
                                inputMode="numeric"
                                placeholder="Rp Max"
                                value={maxPriceInput}
                                onChange={(e) =>
                                    setMaxPriceInput(
                                        e.target.value.replace(/[^0-9]/g, ''),
                                    )
                                }
                                className="h-9 border-[#E6E2D8] bg-[#FAF9F6] text-xs"
                            />
                        </div>
                    </div>
                    <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        className="w-full border-[#0059B8] text-[#0059B8] hover:bg-[#EDF4FC]"
                    >
                        Terapkan Harga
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
                                    'rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors',
                                    active
                                        ? 'border-[#0059B8] bg-[#EDF4FC] text-[#004999]'
                                        : 'border-[#E6E2D8] bg-[#FAF9F6] text-[#4B5563] hover:border-[#0059B8]/40',
                                )}
                            >
                                {preset.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Tipe Pemenuhan */}
            <div className="space-y-2 border-t border-[#F3F1EC] pt-4">
                <h3 className="text-xs font-bold tracking-wide text-[#57534E] uppercase">
                    Tipe Produk
                </h3>
                <div className="space-y-1">
                    {[
                        { value: '', label: 'Semua Tipe' },
                        {
                            value: 'ready_stock',
                            label: 'Siap Ambil (Ready Stock)',
                        },
                        { value: 'pre_order', label: 'Pre-Order' },
                    ].map((opt) => {
                        const selected = filters.fulfillment === opt.value;

                        return (
                            <button
                                key={opt.value || 'all'}
                                type="button"
                                onClick={() =>
                                    applyFilters({ fulfillment: opt.value })
                                }
                                className={cn(
                                    'flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                                    selected
                                        ? 'bg-[#EDF4FC] font-semibold text-[#004999]'
                                        : 'text-[#374151] hover:bg-[#FAF9F6]',
                                )}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Rating */}
            <div className="space-y-2 border-t border-[#F3F1EC] pt-4">
                <h3 className="text-xs font-bold tracking-wide text-[#57534E] uppercase">
                    Rating
                </h3>
                <div className="space-y-1">
                    {[
                        { value: '', label: 'Semua Rating' },
                        { value: '4', label: '4 Bintang ke atas' },
                        { value: '3', label: '3 Bintang ke atas' },
                    ].map((opt) => {
                        const selected = filters.min_rating === opt.value;

                        return (
                            <button
                                key={opt.value || 'all'}
                                type="button"
                                onClick={() =>
                                    applyFilters({ min_rating: opt.value })
                                }
                                className={cn(
                                    'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                                    selected
                                        ? 'bg-[#EDF4FC] font-semibold text-[#004999]'
                                        : 'text-[#374151] hover:bg-[#FAF9F6]',
                                )}
                            >
                                {opt.value && (
                                    <Star
                                        className="size-3.5 fill-amber-400 text-amber-400"
                                        aria-hidden="true"
                                    />
                                )}
                                <span>{opt.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Diskon */}
            <div className="border-t border-[#F3F1EC] pt-4">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm font-medium text-[#111827]">
                    <Checkbox
                        checked={filters.discount}
                        onCheckedChange={(checked) =>
                            applyFilters({ discount: Boolean(checked) })
                        }
                        className="size-[18px] border-slate-300 bg-white data-checked:border-[#0059B8] data-checked:bg-[#0059B8] data-checked:text-white"
                    />
                    <span className="flex items-center gap-1.5">
                        <Tag
                            className="size-3.5 text-[#B91C1C]"
                            aria-hidden="true"
                        />
                        Sedang Diskon
                    </span>
                </label>
            </div>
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

    const isPriceOrRatingSort = PRICE_RATING_SORTS.some(
        (s) => s.value === filters.sort,
    );

    return (
        <>
            <Head title={headTitle} />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                {/* Breadcrumb */}
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#57534E]"
                >
                    <Link
                        href={home()}
                        className="hover:text-[#0059B8] hover:underline"
                    >
                        Beranda
                    </Link>
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                    <span className="text-[#111827]">Pencarian</span>
                    {activeCategory && (
                        <>
                            <ChevronRight
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            <span className="text-[#111827]">
                                {activeCategory.name}
                            </span>
                        </>
                    )}
                </nav>

                {/* Mobile Search + Filter Trigger */}
                <div className="flex items-center gap-2 md:hidden">
                    <Link
                        href={searchInput({
                            query: filters.q ? { q: filters.q } : undefined,
                        })}
                        aria-label="Ubah kata kunci pencarian"
                        className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[#E6E2D8] bg-white px-3.5 text-sm transition-colors hover:border-[#0059B8]/40"
                    >
                        <Search
                            className="size-4 shrink-0 text-[#57534E]"
                            aria-hidden="true"
                        />
                        <span
                            className={cn(
                                'truncate',
                                filters.q
                                    ? 'font-medium text-[#111827]'
                                    : 'text-[#57534E]',
                            )}
                        >
                            {filters.q || 'Cari produk sekolah...'}
                        </span>
                    </Link>
                    <Sheet
                        open={mobileFilterOpen}
                        onOpenChange={setMobileFilterOpen}
                    >
                        <SheetTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                className="relative h-11 shrink-0 border-[#E6E2D8] bg-white px-3.5"
                            >
                                <SlidersHorizontal
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                <span>Filter</span>
                                {activeFilterCount > 0 && (
                                    <span className="ml-0.5 inline-flex size-5 items-center justify-center rounded-full bg-[#0059B8] text-[11px] font-bold text-white">
                                        {activeFilterCount}
                                    </span>
                                )}
                            </Button>
                        </SheetTrigger>
                        <SheetContent
                            side="left"
                            className="w-80 overflow-y-auto bg-white p-5"
                        >
                            <SheetHeader className="mb-4 p-0 text-left">
                                <SheetTitle>Filter Pencarian</SheetTitle>
                                <SheetDescription>
                                    Saring hasil pencarian berdasarkan kategori,
                                    harga, dan rating.
                                </SheetDescription>
                            </SheetHeader>
                            {filterPanelContent}
                        </SheetContent>
                    </Sheet>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16.5rem_1fr]">
                    {/* Desktop Left Filter Sidebar */}
                    <aside
                        aria-label="Filter pencarian"
                        className="hidden self-start rounded-2xl border border-[#E6E2D8] bg-white p-5 lg:sticky lg:top-20 lg:block"
                    >
                        {filterPanelContent}
                    </aside>

                    {/* Right Results Column */}
                    <div className="min-w-0 space-y-4">
                        {/* Sort & Summary Bar */}
                        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6E2D8] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-[#4B5563]">
                                Menampilkan{' '}
                                <span className="font-bold text-[#111827] tabular-nums">
                                    {products.total}
                                </span>{' '}
                                produk
                                {filters.q && (
                                    <>
                                        {' '}
                                        untuk{' '}
                                        <span className="font-bold text-[#111827]">
                                            "{filters.q}"
                                        </span>
                                    </>
                                )}
                            </p>

                            {/* Mobile Sort Select */}
                            <div className="flex items-center gap-2 sm:hidden">
                                <Select
                                    value={filters.sort}
                                    onValueChange={(value) =>
                                        applyFilters({ sort: value })
                                    }
                                >
                                    <SelectTrigger
                                        aria-label="Urutkan hasil"
                                        className="h-10 w-full border-[#E6E2D8] bg-[#FAF9F6]"
                                    >
                                        <SelectValue placeholder="Urutkan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectLabel>Urutkan</SelectLabel>
                                            {ALL_SORTS.map((opt) => (
                                                <SelectItem
                                                    key={opt.value}
                                                    value={opt.value}
                                                >
                                                    {opt.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Desktop Sort Bar */}
                            <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                                <span className="mr-1 text-xs font-semibold text-[#57534E]">
                                    Urutkan:
                                </span>
                                {QUICK_SORTS.map((opt) => {
                                    const active = filters.sort === opt.value;

                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() =>
                                                applyFilters({
                                                    sort: opt.value,
                                                })
                                            }
                                            className={cn(
                                                'h-9 rounded-lg border px-3 text-xs font-semibold transition-colors',
                                                active
                                                    ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                                    : 'border-[#E6E2D8] bg-[#FAF9F6] text-[#374151] hover:border-[#0059B8]/40 hover:bg-[#EDF4FC]',
                                            )}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}

                                <Select
                                    value={
                                        isPriceOrRatingSort ? filters.sort : ''
                                    }
                                    onValueChange={(value) =>
                                        applyFilters({ sort: value })
                                    }
                                >
                                    <SelectTrigger
                                        aria-label="Urutkan harga atau rating"
                                        className={cn(
                                            'h-9 w-[11.5rem] text-xs font-semibold',
                                            isPriceOrRatingSort
                                                ? 'border-[#0059B8] bg-[#EDF4FC] text-[#004999]'
                                                : 'border-[#E6E2D8] bg-[#FAF9F6] text-[#374151]',
                                        )}
                                    >
                                        <SelectValue placeholder="Harga / Rating" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectLabel>
                                                Harga & Rating
                                            </SelectLabel>
                                            {PRICE_RATING_SORTS.map((opt) => (
                                                <SelectItem
                                                    key={opt.value}
                                                    value={opt.value}
                                                >
                                                    {opt.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Active Filter Chips */}
                        {activeChips.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                {activeChips.map((chip) => (
                                    <button
                                        key={chip.key}
                                        type="button"
                                        onClick={chip.onClear}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C7DEF9] bg-[#EDF4FC] px-3 py-1 text-xs font-semibold text-[#004999] transition-colors hover:bg-[#DCEBFA]"
                                    >
                                        <span>{chip.label}</span>
                                        <X
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={clearEverything}
                                    className="px-2 py-1 text-xs font-semibold text-[#57534E] hover:text-[#111827] hover:underline"
                                >
                                    Hapus semua
                                </button>
                            </div>
                        )}

                        {/* Results Grid or Empty State */}
                        {isLoading ? (
                            <ProductGridSkeleton count={8} />
                        ) : products.data.length === 0 ? (
                            <div className="space-y-6">
                                <WorkspaceEmptyState
                                    icon={Package}
                                    title="Produk tidak ditemukan"
                                    description="Coba gunakan kata kunci yang lebih umum atau kurangi filter yang sedang aktif."
                                    action={{
                                        label: 'Reset Pencarian',
                                        onClick: clearEverything,
                                    }}
                                    className="border-[#E6E2D8]"
                                />

                                {recommendedProducts.length > 0 && (
                                    <section className="space-y-3">
                                        <h2 className="font-heading text-base font-bold text-[#111827]">
                                            Rekomendasi Produk Populer
                                        </h2>
                                        <ProductGrid>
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
                                <ProductGrid>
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
                                    className="border-[#E6E2D8]"
                                />
                            </>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
