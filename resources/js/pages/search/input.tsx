import { Head, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Clock,
    Flame,
    Package,
    Search,
    Tag,
    TrendingUp,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import {
    readRecentSearches,
    saveRecentSearch,
    writeRecentSearches,
} from '@/lib/search-suggestions';
import type {
    SuggestionCategory,
    SuggestionPayload,
    SuggestionProduct,
} from '@/lib/search-suggestions';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { show as catalogShow } from '@/routes/catalog';
import {
    index as searchIndex,
    suggestions as searchSuggestions,
} from '@/routes/search';

type SearchInputPageProps = {
    initialQuery: string;
    popularCategories: SuggestionCategory[];
    trendingProducts: SuggestionProduct[];
};

type SelectableOption =
    | { kind: 'recent'; term: string }
    | { kind: 'keyword'; term: string }
    | { kind: 'category'; category: SuggestionCategory }
    | { kind: 'product'; product: SuggestionProduct }
    | { kind: 'submit'; term: string };

function HighlightedMatch({ text, query }: { text: string; query: string }) {
    const trimmed = query.trim();

    if (!trimmed) {
        return <>{text}</>;
    }

    const lowerText = text.toLowerCase();
    const lowerQuery = trimmed.toLowerCase();
    const index = lowerText.indexOf(lowerQuery);

    if (index === -1) {
        return <>{text}</>;
    }

    const before = text.slice(0, index);
    const match = text.slice(index, index + trimmed.length);
    const after = text.slice(index + trimmed.length);

    return (
        <>
            {before}
            <span className="font-semibold text-[#0071e3]">{match}</span>
            {after}
        </>
    );
}

export default function SearchInputPage({
    initialQuery,
    popularCategories,
    trendingProducts,
}: SearchInputPageProps) {
    const [query, setQuery] = useState(initialQuery);
    const [recentSearches, setRecentSearches] = useState<string[]>(() =>
        readRecentSearches(),
    );
    const [loading, setLoading] = useState(false);
    const [liveData, setLiveData] = useState<SuggestionPayload | null>(null);
    const [activeIndex, setActiveIndex] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);

    const trimmedQuery = query.trim();
    const activeLiveData =
        trimmedQuery !== '' && liveData?.query === trimmedQuery
            ? liveData
            : null;
    const isSearching = trimmedQuery !== '' && loading;

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        if (trimmedQuery === '') {
            return;
        }

        const controller = new AbortController();

        const timer = window.setTimeout(async () => {
            setLoading(true);

            try {
                const url = searchSuggestions({
                    query: { q: trimmedQuery },
                }).url;
                const response = await fetch(url, {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                    signal: controller.signal,
                });

                if (!response.ok) {
                    return;
                }

                const json = (await response.json()) as SuggestionPayload;
                setLiveData(json);
                setActiveIndex(-1);
            } catch {
                // Ignore aborted requests or transient network failures.
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 200);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [trimmedQuery]);

    const selectableOptions = useMemo<SelectableOption[]>(() => {
        const items: SelectableOption[] = [];

        if (trimmedQuery === '') {
            for (const term of recentSearches) {
                items.push({ kind: 'recent', term });
            }

            for (const product of trendingProducts) {
                items.push({ kind: 'product', product });
            }

            return items;
        }

        for (const term of activeLiveData?.keywords ?? []) {
            items.push({ kind: 'keyword', term });
        }

        for (const category of activeLiveData?.categories ?? []) {
            items.push({ kind: 'category', category });
        }

        for (const product of activeLiveData?.products ?? []) {
            items.push({ kind: 'product', product });
        }

        items.push({ kind: 'submit', term: trimmedQuery });

        return items;
    }, [trimmedQuery, recentSearches, trendingProducts, activeLiveData]);

    const handleBack = () => {
        if (typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();

            return;
        }

        router.visit(home());
    };

    const navigateToSearch = (term: string, categorySlug?: string) => {
        const cleanTerm = term.trim();

        if (cleanTerm) {
            setRecentSearches(saveRecentSearch(cleanTerm));
        }

        router.visit(
            searchIndex({
                query: {
                    ...(cleanTerm ? { q: cleanTerm } : {}),
                    ...(categorySlug ? { category: categorySlug } : {}),
                },
            }),
        );
    };

    const navigateToProduct = (product: SuggestionProduct) => {
        setRecentSearches(saveRecentSearch(product.name));
        router.visit(catalogShow(product.slug));
    };

    const executeOption = (option: SelectableOption) => {
        switch (option.kind) {
            case 'recent':
            case 'keyword':
            case 'submit':
                navigateToSearch(option.term);
                break;
            case 'category':
                navigateToSearch('', option.category.slug);
                break;
            case 'product':
                navigateToProduct(option.product);
                break;
        }
    };

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();

        if (activeIndex >= 0 && selectableOptions[activeIndex]) {
            executeOption(selectableOptions[activeIndex]);

            return;
        }

        navigateToSearch(query);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
            handleBack();

            return;
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault();

            if (selectableOptions.length > 0) {
                setActiveIndex((prev) =>
                    prev < selectableOptions.length - 1 ? prev + 1 : 0,
                );
            }
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();

            if (selectableOptions.length > 0) {
                setActiveIndex((prev) =>
                    prev > 0 ? prev - 1 : selectableOptions.length - 1,
                );
            }
        }
    };

    const removeRecentItem = (term: string, event: React.MouseEvent) => {
        event.stopPropagation();
        const next = recentSearches.filter((item) => item !== term);
        writeRecentSearches(next);
        setRecentSearches(next);
    };

    const clearAllRecent = () => {
        writeRecentSearches([]);
        setRecentSearches([]);
    };

    let optionCursor = 0;

    return (
        <>
            <Head title="Cari Produk" />

            <div className="min-h-dvh bg-white text-[#1d1d1f]">
                {/* Sticky Top Search Header */}
                <header className="sticky top-0 z-20 border-b border-[#d2d2d7]/60 bg-white/85 backdrop-blur-[20px]">
                    <div className="mx-auto flex h-16 w-full max-w-3xl items-center gap-2 px-3 sm:px-6">
                        <button
                            type="button"
                            onClick={handleBack}
                            aria-label="Kembali"
                            className="flex size-10 shrink-0 items-center justify-center rounded-[8px] text-[#6e6e73] transition-colors hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                        >
                            <ArrowLeft className="size-5" aria-hidden="true" />
                        </button>

                        <form
                            onSubmit={handleSubmit}
                            className="relative flex flex-1 items-center gap-2"
                        >
                            <div className="relative flex-1">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#6e6e73]"
                                    aria-hidden="true"
                                />
                                <Input
                                    ref={inputRef}
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    type="search"
                                    autoFocus
                                    aria-label="Cari produk sekolah"
                                    placeholder="Cari seragam, alat praktik, atau makanan..."
                                    className="h-11 rounded-[8px] border-[#d2d2d7] bg-[#f5f5f7] pr-10 pl-10 text-sm text-[#1d1d1f] placeholder:text-[#6e6e73] focus-visible:border-[#0071e3] focus-visible:bg-white"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQuery('');
                                            setActiveIndex(-1);
                                            inputRef.current?.focus();
                                        }}
                                        aria-label="Hapus kata kunci"
                                        className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-[6px] text-[#6e6e73] hover:bg-[#e8e8ed] hover:text-[#1d1d1f]"
                                    >
                                        <X
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}
                            </div>
                            <button
                                type="submit"
                                className="inline-flex h-11 shrink-0 items-center justify-center rounded-[980px] bg-[#0071e3] px-5 text-sm font-medium text-white transition hover:opacity-88"
                            >
                                Cari
                            </button>
                        </form>
                    </div>
                </header>

                {/* Main Search Suggestions Body */}
                <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-5 sm:px-6">
                    {trimmedQuery === '' ? (
                        <>
                            {recentSearches.length > 0 && (
                                <section className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                            <Clock
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Pencarian Terakhir
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={clearAllRecent}
                                            className="text-xs font-medium text-[#0071e3] hover:underline"
                                        >
                                            Hapus semua
                                        </button>
                                    </div>
                                    <div className="divide-y divide-[#d2d2d7]/40 overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
                                        {recentSearches.map((term) => {
                                            const idx = optionCursor++;
                                            const selected =
                                                idx === activeIndex;

                                            return (
                                                <div
                                                    key={term}
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() =>
                                                        navigateToSearch(term)
                                                    }
                                                    onKeyDown={(e) => {
                                                        if (
                                                            e.key === 'Enter' ||
                                                            e.key === ' '
                                                        ) {
                                                            e.preventDefault();
                                                            navigateToSearch(
                                                                term,
                                                            );
                                                        }
                                                    }}
                                                    className={cn(
                                                        'flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm transition-colors',
                                                        selected
                                                            ? 'bg-[#0071e3]/10 text-[#0071e3]'
                                                            : 'text-[#1d1d1f] hover:bg-[#e8e8ed]/60',
                                                    )}
                                                >
                                                    <span className="flex min-w-0 items-center gap-2.5 truncate">
                                                        <Clock
                                                            className="size-4 shrink-0 text-[#6e6e73]"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="truncate font-medium">
                                                            {term}
                                                        </span>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) =>
                                                            removeRecentItem(
                                                                term,
                                                                e,
                                                            )
                                                        }
                                                        aria-label={`Hapus ${term} dari riwayat`}
                                                        className="flex size-7 shrink-0 items-center justify-center rounded-[6px] text-[#6e6e73] hover:bg-white hover:text-[#1d1d1f]"
                                                    >
                                                        <X
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>
                            )}

                            {popularCategories.length > 0 && (
                                <section className="space-y-2.5">
                                    <h2 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                        <TrendingUp
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Kategori Populer
                                    </h2>
                                    <div className="flex flex-wrap gap-2">
                                        {popularCategories.map((category) => (
                                            <button
                                                key={category.id}
                                                type="button"
                                                onClick={() =>
                                                    navigateToSearch(
                                                        '',
                                                        category.slug,
                                                    )
                                                }
                                                className="inline-flex min-h-10 items-center gap-1.5 rounded-[980px] border-0 bg-[#f5f5f7] px-4 py-2 text-sm font-medium text-[#1d1d1f] transition-colors hover:bg-[#0071e3]/10 hover:text-[#0071e3]"
                                            >
                                                <Tag
                                                    className="size-3.5 text-[#0071e3]"
                                                    aria-hidden="true"
                                                />
                                                {category.name}
                                            </button>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {trendingProducts.length > 0 && (
                                <section className="space-y-2.5">
                                    <h2 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                        <Flame
                                            className="size-3.5 text-[#ff9500]"
                                            aria-hidden="true"
                                        />
                                        Produk Terlaris
                                    </h2>
                                    <div className="divide-y divide-[#d2d2d7]/40 overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
                                        {trendingProducts.map((product) => {
                                            const idx = optionCursor++;

                                            return (
                                                <ProductSuggestionRow
                                                    key={product.id}
                                                    product={product}
                                                    selected={
                                                        idx === activeIndex
                                                    }
                                                    onSelect={() =>
                                                        navigateToProduct(
                                                            product,
                                                        )
                                                    }
                                                />
                                            );
                                        })}
                                    </div>
                                </section>
                            )}
                        </>
                    ) : (
                        <div className="space-y-4">
                            {isSearching && (
                                <div className="flex items-center gap-2 rounded-[12px] border-0 bg-[#f5f5f7] px-4 py-3 text-xs text-[#6e6e73]">
                                    <Spinner className="size-4" />
                                    <span>Mencari saran produk...</span>
                                </div>
                            )}

                            {(activeLiveData?.keywords.length ?? 0) > 0 && (
                                <section className="divide-y divide-[#d2d2d7]/40 overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
                                    {activeLiveData?.keywords.map((term) => {
                                        const idx = optionCursor++;
                                        const selected = idx === activeIndex;

                                        return (
                                            <button
                                                key={term}
                                                type="button"
                                                onClick={() =>
                                                    navigateToSearch(term)
                                                }
                                                className={cn(
                                                    'flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors',
                                                    selected
                                                        ? 'bg-[#0071e3]/10 text-[#0071e3]'
                                                        : 'text-[#1d1d1f] hover:bg-[#e8e8ed]/60',
                                                )}
                                            >
                                                <Search
                                                    className="size-4 shrink-0 text-[#6e6e73]"
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">
                                                    <HighlightedMatch
                                                        text={term}
                                                        query={trimmedQuery}
                                                    />
                                                </span>
                                            </button>
                                        );
                                    })}
                                </section>
                            )}

                            {(activeLiveData?.categories.length ?? 0) > 0 && (
                                <section className="space-y-2">
                                    <h2 className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                        Kategori Cocok
                                    </h2>
                                    <div className="divide-y divide-[#d2d2d7]/40 overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
                                        {activeLiveData?.categories.map(
                                            (category) => {
                                                const idx = optionCursor++;
                                                const selected =
                                                    idx === activeIndex;

                                                return (
                                                    <button
                                                        key={category.id}
                                                        type="button"
                                                        onClick={() =>
                                                            navigateToSearch(
                                                                '',
                                                                category.slug,
                                                            )
                                                        }
                                                        className={cn(
                                                            'flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors',
                                                            selected
                                                                ? 'bg-[#0071e3]/10 text-[#0071e3]'
                                                                : 'text-[#1d1d1f] hover:bg-[#e8e8ed]/60',
                                                        )}
                                                    >
                                                        <Tag
                                                            className="size-4 shrink-0 text-[#0071e3]"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="truncate">
                                                            Cari di kategori{' '}
                                                            <span className="font-semibold text-[#0071e3]">
                                                                {category.name}
                                                            </span>
                                                        </span>
                                                    </button>
                                                );
                                            },
                                        )}
                                    </div>
                                </section>
                            )}

                            {(activeLiveData?.products.length ?? 0) > 0 && (
                                <section className="space-y-2">
                                    <h2 className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                        Produk Terkait
                                    </h2>
                                    <div className="divide-y divide-[#d2d2d7]/40 overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
                                        {activeLiveData?.products.map(
                                            (product) => {
                                                const idx = optionCursor++;

                                                return (
                                                    <ProductSuggestionRow
                                                        key={product.id}
                                                        product={product}
                                                        query={trimmedQuery}
                                                        selected={
                                                            idx === activeIndex
                                                        }
                                                        onSelect={() =>
                                                            navigateToProduct(
                                                                product,
                                                            )
                                                        }
                                                    />
                                                );
                                            },
                                        )}
                                    </div>
                                </section>
                            )}

                            {!isSearching &&
                                activeLiveData !== null &&
                                activeLiveData.keywords.length === 0 &&
                                activeLiveData.categories.length === 0 &&
                                activeLiveData.products.length === 0 && (
                                    <div className="rounded-[12px] border-0 bg-[#f5f5f7] px-4 py-4 text-sm text-[#6e6e73]">
                                        Tidak ada saran langsung untuk "
                                        {trimmedQuery}". Tekan tombol di bawah
                                        untuk melihat hasil pencarian.
                                    </div>
                                )}

                            {(() => {
                                const idx = optionCursor++;
                                const selected = idx === activeIndex;

                                return (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigateToSearch(trimmedQuery)
                                        }
                                        className={cn(
                                            'flex w-full items-center justify-between rounded-[980px] border-0 px-5 py-3.5 text-left text-sm font-medium transition-colors',
                                            selected
                                                ? 'bg-[#0071e3] text-white'
                                                : 'bg-[#0071e3]/10 text-[#0071e3] hover:bg-[#0071e3]/18',
                                        )}
                                    >
                                        <span className="truncate">
                                            Lihat semua hasil untuk "
                                            {trimmedQuery}"
                                        </span>
                                        <Search
                                            className="size-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                    </button>
                                );
                            })()}
                        </div>
                    )}
                </main>
            </div>
        </>
    );
}

function ProductSuggestionRow({
    product,
    query = '',
    selected,
    onSelect,
}: {
    product: SuggestionProduct;
    query?: string;
    selected: boolean;
    onSelect: () => void;
}) {
    const imgSrc = productImageUrl(product.image);

    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors',
                selected
                    ? 'bg-[#0071e3]/10 text-[#0071e3]'
                    : 'text-[#1d1d1f] hover:bg-[#e8e8ed]/60',
            )}
        >
            <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-white">
                {imgSrc ? (
                    <img
                        src={imgSrc}
                        alt=""
                        className="size-full object-cover"
                    />
                ) : (
                    <Package
                        className="size-4 text-[#6e6e73]"
                        aria-hidden="true"
                    />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#1d1d1f]">
                    <HighlightedMatch text={product.name} query={query} />
                </p>
                <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#0071e3] tabular-nums">
                        {formatRupiah(product.price)}
                    </span>
                    {product.is_pre_order && (
                        <span className="rounded-full bg-[#0071e3]/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-[#0071e3] uppercase">
                            PO
                        </span>
                    )}
                    <span className="truncate text-[#6e6e73]">
                        · {product.category_name}
                    </span>
                </div>
            </div>
        </button>
    );
}
