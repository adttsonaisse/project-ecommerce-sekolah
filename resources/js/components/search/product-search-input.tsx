import { router } from '@inertiajs/react';
import {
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
import { cn } from '@/lib/utils';
import { show as catalogShow } from '@/routes/catalog';
import {
    index as searchIndex,
    suggestions as searchSuggestions,
} from '@/routes/search';

const RECENT_SEARCHES_KEY = 'educart_recent_searches';
const MAX_RECENT_SEARCHES = 6;

type SuggestionCategory = {
    id: number;
    name: string;
    slug: string;
    products_count?: number;
};

type SuggestionProduct = {
    id: number;
    name: string;
    slug: string;
    price: number;
    original_price: number | null;
    image: string | null;
    is_pre_order: boolean;
    category_name: string;
};

type SuggestionPayload = {
    query: string;
    keywords: string[];
    categories: SuggestionCategory[];
    products: SuggestionProduct[];
    popular_categories: SuggestionCategory[];
    trending_products: SuggestionProduct[];
};

type SelectableOption =
    | { kind: 'recent'; term: string }
    | { kind: 'keyword'; term: string }
    | { kind: 'category'; category: SuggestionCategory }
    | { kind: 'product'; product: SuggestionProduct }
    | { kind: 'submit'; term: string };

type ProductSearchInputProps = {
    initialQuery?: string;
    placeholder?: string;
    ariaLabel?: string;
    autoFocus?: boolean;
    className?: string;
    inputClassName?: string;
    preserveCategory?: string;
    onNavigate?: () => void;
    variant?: 'header' | 'inline';
};

function readRecentSearches(): string[] {
    if (typeof window === 'undefined') {
        return [];
    }

    try {
        const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);

        if (!raw) {
            return [];
        }

        const parsed: unknown = JSON.parse(raw);

        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, MAX_RECENT_SEARCHES);
    } catch {
        return [];
    }
}

function writeRecentSearches(items: string[]): void {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
    } catch {
        // Ignore storage errors in private browsing modes.
    }
}

function saveRecentSearch(term: string): string[] {
    const trimmed = term.trim();

    if (!trimmed) {
        return readRecentSearches();
    }

    const current = readRecentSearches();
    const next = [
        trimmed,
        ...current.filter(
            (item) => item.toLowerCase() !== trimmed.toLowerCase(),
        ),
    ].slice(0, MAX_RECENT_SEARCHES);

    writeRecentSearches(next);

    return next;
}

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
            <span className="font-bold text-[#0059B8]">{match}</span>
            {after}
        </>
    );
}

export function ProductSearchInput({
    initialQuery = '',
    placeholder = 'Cari seragam, alat praktik, atau makanan sekolah...',
    ariaLabel = 'Cari produk sekolah',
    autoFocus = false,
    className,
    inputClassName,
    preserveCategory,
    onNavigate,
    variant = 'header',
}: ProductSearchInputProps) {
    const [query, setQuery] = useState(initialQuery);
    const [syncedInitial, setSyncedInitial] = useState(initialQuery);
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [recentSearches, setRecentSearches] = useState<string[]>(() =>
        readRecentSearches(),
    );
    const [data, setData] = useState<SuggestionPayload | null>(null);
    const [activeIndex, setActiveIndex] = useState(-1);

    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const emptyCacheRef = useRef<SuggestionPayload | null>(null);

    if (initialQuery !== syncedInitial) {
        setSyncedInitial(initialQuery);
        setQuery(initialQuery);
    }

    useEffect(() => {
        const handleOutside = (event: PointerEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
                setActiveIndex(-1);
            }
        };

        document.addEventListener('pointerdown', handleOutside);

        return () => document.removeEventListener('pointerdown', handleOutside);
    }, []);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const trimmed = query.trim();

        if (trimmed === '' && emptyCacheRef.current !== null) {
            setData(emptyCacheRef.current);
            setLoading(false);

            return;
        }

        const controller = new AbortController();
        const delay = trimmed === '' ? 0 : 200;

        setLoading(true);
        const timer = window.setTimeout(async () => {
            try {
                const url = searchSuggestions({
                    query: trimmed ? { q: trimmed } : undefined,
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

                if (trimmed === '') {
                    emptyCacheRef.current = json;
                }

                setData(json);
                setActiveIndex(-1);
            } catch {
                // Ignore aborted requests or transient network failures.
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, delay);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [isOpen, query]);

    const trimmedQuery = query.trim();

    const selectableOptions = useMemo<SelectableOption[]>(() => {
        if (!isOpen) {
            return [];
        }

        const items: SelectableOption[] = [];

        if (trimmedQuery === '') {
            for (const term of recentSearches) {
                items.push({ kind: 'recent', term });
            }

            for (const product of data?.trending_products ?? []) {
                items.push({ kind: 'product', product });
            }

            return items;
        }

        for (const term of data?.keywords ?? []) {
            items.push({ kind: 'keyword', term });
        }

        for (const category of data?.categories ?? []) {
            items.push({ kind: 'category', category });
        }

        for (const product of data?.products ?? []) {
            items.push({ kind: 'product', product });
        }

        items.push({ kind: 'submit', term: trimmedQuery });

        return items;
    }, [isOpen, trimmedQuery, recentSearches, data]);

    const navigateToSearch = (term: string, categorySlug?: string) => {
        const cleanTerm = term.trim();

        if (cleanTerm) {
            setRecentSearches(saveRecentSearch(cleanTerm));
        }

        const nextCategory = categorySlug ?? (preserveCategory || undefined);
        setIsOpen(false);
        setActiveIndex(-1);
        onNavigate?.();

        router.visit(
            searchIndex({
                query: {
                    ...(cleanTerm ? { q: cleanTerm } : {}),
                    ...(nextCategory ? { category: nextCategory } : {}),
                },
            }),
        );
    };

    const navigateToProduct = (product: SuggestionProduct) => {
        setRecentSearches(saveRecentSearch(product.name));
        setIsOpen(false);
        setActiveIndex(-1);
        onNavigate?.();
        router.visit(catalogShow(product.slug));
    };

    const executeOption = (option: SelectableOption) => {
        switch (option.kind) {
            case 'recent':
            case 'keyword':
            case 'submit':
                setQuery(option.term);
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
        if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            setIsOpen(true);

            return;
        }

        if (!isOpen) {
            return;
        }

        if (event.key === 'Escape') {
            setIsOpen(false);
            setActiveIndex(-1);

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

    const hasEmptyContent =
        recentSearches.length > 0 ||
        (data?.popular_categories.length ?? 0) > 0 ||
        (data?.trending_products.length ?? 0) > 0;

    const showDropdown =
        isOpen && (trimmedQuery !== '' || hasEmptyContent || loading);

    let optionCursor = 0;

    return (
        <div ref={containerRef} className={cn('relative w-full', className)}>
            <form onSubmit={handleSubmit} className="relative flex w-full">
                <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-[18px] -translate-y-1/2 text-[#57534E]"
                    aria-hidden="true"
                />
                <Input
                    ref={inputRef}
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setIsOpen(true);
                    }}
                    onFocus={() => {
                        setRecentSearches(readRecentSearches());
                        setIsOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    autoFocus={autoFocus}
                    type="search"
                    role="combobox"
                    aria-expanded={showDropdown}
                    aria-autocomplete="list"
                    aria-controls="educart-search-suggestions"
                    aria-label={ariaLabel}
                    placeholder={placeholder}
                    className={cn(
                        variant === 'header'
                            ? 'h-11 rounded-[10px] border-[#E6E2D8] bg-white pr-20 pl-10 text-sm text-[#111827] placeholder:text-[#57534E] focus-visible:border-[#0059B8]'
                            : 'h-11 rounded-[10px] border-[#E6E2D8] bg-[#FAF9F6] pr-20 pl-10 text-sm text-[#111827] placeholder:text-[#57534E] focus-visible:border-[#0059B8]',
                        inputClassName,
                    )}
                />
                <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-1">
                    {query && (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery('');
                                setActiveIndex(-1);
                                inputRef.current?.focus();
                            }}
                            aria-label="Hapus kata kunci"
                            className="flex size-8 items-center justify-center rounded-lg text-[#57534E] transition hover:bg-[#F3F1EC] hover:text-[#111827]"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                    )}
                    <button
                        type="submit"
                        aria-label="Cari"
                        className="inline-flex h-8 items-center justify-center rounded-lg bg-[#0059B8] px-3 text-xs font-semibold text-white transition hover:bg-[#004999]"
                    >
                        Cari
                    </button>
                </div>
            </form>

            {showDropdown && (
                <div
                    id="educart-search-suggestions"
                    role="listbox"
                    aria-label="Saran pencarian"
                    className="absolute top-[calc(100%+6px)] right-0 left-0 z-50 max-h-[75vh] overflow-y-auto rounded-2xl border border-[#E6E2D8] bg-white p-2 shadow-[0_14px_34px_rgba(17,24,39,0.12)]"
                >
                    {loading && (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs text-[#57534E]">
                            <Spinner className="size-3.5" />
                            <span>Mencari saran produk...</span>
                        </div>
                    )}

                    {/* Empty Focus State: Recent Searches + Popular Categories + Trending Products */}
                    {trimmedQuery === '' && (
                        <div className="space-y-3 p-1">
                            {recentSearches.length > 0 && (
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between px-2 py-1">
                                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
                                            <Clock
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Pencarian Terakhir
                                        </span>
                                        <button
                                            type="button"
                                            onClick={clearAllRecent}
                                            className="text-xs font-semibold text-[#0059B8] hover:underline"
                                        >
                                            Hapus semua
                                        </button>
                                    </div>
                                    <div className="space-y-0.5">
                                        {recentSearches.map((term) => {
                                            const idx = optionCursor++;
                                            const selected =
                                                idx === activeIndex;

                                            return (
                                                <div
                                                    key={term}
                                                    role="option"
                                                    aria-selected={selected}
                                                    onClick={() =>
                                                        executeOption({
                                                            kind: 'recent',
                                                            term,
                                                        })
                                                    }
                                                    className={cn(
                                                        'flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm transition-colors',
                                                        selected
                                                            ? 'bg-[#EDF4FC] text-[#004999]'
                                                            : 'text-[#111827] hover:bg-[#FAF9F6]',
                                                    )}
                                                >
                                                    <span className="flex min-w-0 items-center gap-2.5 truncate">
                                                        <Clock
                                                            className="size-3.5 shrink-0 text-[#57534E]"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="truncate">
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
                                                        className="flex size-6 shrink-0 items-center justify-center rounded-md text-[#57534E] hover:bg-[#E6E2D8]/60 hover:text-[#111827]"
                                                    >
                                                        <X
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {(data?.popular_categories.length ?? 0) > 0 && (
                                <div className="space-y-2 border-t border-[#F3F1EC] pt-2.5">
                                    <p className="flex items-center gap-1.5 px-2 text-xs font-semibold text-[#57534E]">
                                        <TrendingUp
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Kategori Populer
                                    </p>
                                    <div className="flex flex-wrap gap-1.5 px-2">
                                        {data?.popular_categories.map(
                                            (category) => (
                                                <button
                                                    key={category.id}
                                                    type="button"
                                                    onClick={() =>
                                                        navigateToSearch(
                                                            '',
                                                            category.slug,
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-lg border border-[#E6E2D8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#0059B8]/40 hover:bg-[#EDF4FC] hover:text-[#004999]"
                                                >
                                                    {category.name}
                                                </button>
                                            ),
                                        )}
                                    </div>
                                </div>
                            )}

                            {(data?.trending_products.length ?? 0) > 0 && (
                                <div className="space-y-1 border-t border-[#F3F1EC] pt-2.5">
                                    <p className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold text-[#57534E]">
                                        <Flame
                                            className="size-3.5 text-amber-600"
                                            aria-hidden="true"
                                        />
                                        Produk Terlaris
                                    </p>
                                    {data?.trending_products.map((product) => {
                                        const idx = optionCursor++;

                                        return (
                                            <SuggestionProductRow
                                                key={product.id}
                                                product={product}
                                                selected={idx === activeIndex}
                                                onSelect={() =>
                                                    navigateToProduct(product)
                                                }
                                            />
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Typing State: Keywords + Matching Categories + Product Quick Previews */}
                    {trimmedQuery !== '' && (
                        <div className="space-y-2 p-1">
                            {(data?.keywords.length ?? 0) > 0 && (
                                <div className="space-y-0.5">
                                    {data?.keywords.map((term) => {
                                        const idx = optionCursor++;
                                        const selected = idx === activeIndex;

                                        return (
                                            <button
                                                key={term}
                                                type="button"
                                                role="option"
                                                aria-selected={selected}
                                                onClick={() =>
                                                    executeOption({
                                                        kind: 'keyword',
                                                        term,
                                                    })
                                                }
                                                className={cn(
                                                    'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                                                    selected
                                                        ? 'bg-[#EDF4FC] text-[#004999]'
                                                        : 'text-[#111827] hover:bg-[#FAF9F6]',
                                                )}
                                            >
                                                <Search
                                                    className="size-3.5 shrink-0 text-[#57534E]"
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
                                </div>
                            )}

                            {(data?.categories.length ?? 0) > 0 && (
                                <div className="space-y-0.5 border-t border-[#F3F1EC] pt-2">
                                    <p className="px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#57534E] uppercase">
                                        Kategori
                                    </p>
                                    {data?.categories.map((category) => {
                                        const idx = optionCursor++;
                                        const selected = idx === activeIndex;

                                        return (
                                            <button
                                                key={category.id}
                                                type="button"
                                                role="option"
                                                aria-selected={selected}
                                                onClick={() =>
                                                    executeOption({
                                                        kind: 'category',
                                                        category,
                                                    })
                                                }
                                                className={cn(
                                                    'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                                                    selected
                                                        ? 'bg-[#EDF4FC] text-[#004999]'
                                                        : 'text-[#111827] hover:bg-[#FAF9F6]',
                                                )}
                                            >
                                                <Tag
                                                    className="size-3.5 shrink-0 text-[#0059B8]"
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">
                                                    Cari di kategori{' '}
                                                    <span className="font-semibold text-[#0059B8]">
                                                        {category.name}
                                                    </span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {(data?.products.length ?? 0) > 0 && (
                                <div className="space-y-0.5 border-t border-[#F3F1EC] pt-2">
                                    <p className="px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#57534E] uppercase">
                                        Produk Terkait
                                    </p>
                                    {data?.products.map((product) => {
                                        const idx = optionCursor++;

                                        return (
                                            <SuggestionProductRow
                                                key={product.id}
                                                product={product}
                                                query={trimmedQuery}
                                                selected={idx === activeIndex}
                                                onSelect={() =>
                                                    navigateToProduct(product)
                                                }
                                            />
                                        );
                                    })}
                                </div>
                            )}

                            {!loading &&
                                (data?.keywords.length ?? 0) === 0 &&
                                (data?.categories.length ?? 0) === 0 &&
                                (data?.products.length ?? 0) === 0 && (
                                    <p className="px-3 py-2 text-xs text-[#57534E]">
                                        Tidak ada saran langsung untuk "
                                        {trimmedQuery}". Tekan Enter untuk
                                        mencari di halaman pencarian.
                                    </p>
                                )}

                            {(() => {
                                const idx = optionCursor++;
                                const selected = idx === activeIndex;

                                return (
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={selected}
                                        onClick={() =>
                                            navigateToSearch(trimmedQuery)
                                        }
                                        className={cn(
                                            'flex w-full items-center justify-between rounded-xl border-t border-[#F3F1EC] px-3 py-2.5 text-left text-xs font-semibold transition-colors',
                                            selected
                                                ? 'bg-[#EDF4FC] text-[#004999]'
                                                : 'text-[#0059B8] hover:bg-[#EDF4FC]/60',
                                        )}
                                    >
                                        <span className="truncate">
                                            Lihat semua hasil untuk "
                                            {trimmedQuery}"
                                        </span>
                                        <Search
                                            className="size-3.5 shrink-0"
                                            aria-hidden="true"
                                        />
                                    </button>
                                );
                            })()}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function SuggestionProductRow({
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
            role="option"
            aria-selected={selected}
            onClick={onSelect}
            className={cn(
                'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors',
                selected
                    ? 'bg-[#EDF4FC] text-[#004999]'
                    : 'text-[#111827] hover:bg-[#FAF9F6]',
            )}
        >
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E6E2D8] bg-[#FAF9F6]">
                {imgSrc ? (
                    <img
                        src={imgSrc}
                        alt=""
                        className="size-full object-cover"
                    />
                ) : (
                    <Package
                        className="size-4 text-[#57534E]"
                        aria-hidden="true"
                    />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#111827]">
                    <HighlightedMatch text={product.name} query={query} />
                </p>
                <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#0059B8] tabular-nums">
                        {formatRupiah(product.price)}
                    </span>
                    {product.is_pre_order && (
                        <span className="rounded bg-[#EDF4FC] px-1.5 py-0.5 text-[10px] font-bold text-[#004999]">
                            PO
                        </span>
                    )}
                    <span className="truncate text-[#57534E]">
                        · {product.category_name}
                    </span>
                </div>
            </div>
        </button>
    );
}
