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
import { show as catalogShow } from '@/routes/catalog';
import {
    index as searchIndex,
    suggestions as searchSuggestions,
} from '@/routes/search';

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
    variant?: 'header' | 'inline' | 'dark-glass';
};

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
            <span className="font-semibold text-brand">{match}</span>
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

    // "/" focuses the navbar search, as hinted by the kbd badge.
    useEffect(() => {
        if (variant !== 'header') {
            return;
        }

        const handleSlash = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            const isTyping =
                target?.isContentEditable ||
                ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');

            if (
                event.key === '/' &&
                !isTyping &&
                !event.metaKey &&
                !event.ctrlKey
            ) {
                event.preventDefault();
                inputRef.current?.focus();
            }
        };

        window.addEventListener('keydown', handleSlash);

        return () => window.removeEventListener('keydown', handleSlash);
    }, [variant]);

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

    const isDarkGlass = variant === 'dark-glass';
    const isHeader = variant === 'header';

    return (
        <div ref={containerRef} className={cn('relative w-full', className)}>
            <form onSubmit={handleSubmit} className="relative flex w-full">
                <Search
                    className={cn(
                        'pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2',
                        isDarkGlass ? 'text-[#94A3B8]' : 'text-subtle',
                    )}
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
                        variant === 'dark-glass'
                            ? 'h-10 rounded-full border-white/15 bg-white/10 pr-20 pl-10 text-sm text-canvas placeholder:text-[#94A3B8] focus-visible:border-[#6366F1] focus-visible:bg-white/15 focus-visible:ring-[#6366F1]/25'
                            : variant === 'header'
                              ? cn(
                                    'h-11 rounded-full border-transparent bg-canvas pl-11 text-[13px] text-ink placeholder:text-subtle focus-visible:border-brand focus-visible:bg-white',
                                    query ? 'pr-12' : 'pr-11',
                                    query && 'border-brand bg-white',
                                )
                              : 'h-11 rounded-full border-transparent bg-canvas pr-20 pl-11 text-sm text-ink placeholder:text-subtle focus-visible:border-brand focus-visible:bg-white',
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
                            className={cn(
                                'flex size-8 items-center justify-center rounded-full transition',
                                isDarkGlass
                                    ? 'text-[#94A3B8] hover:bg-white/15 hover:text-white'
                                    : 'text-subtle hover:bg-canvas hover:text-ink',
                            )}
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                    )}
                    {isHeader ? (
                        !query && (
                            <kbd
                                aria-hidden="true"
                                className="mr-2 rounded-[8px] bg-white px-[7px] py-[3px] font-sans text-[11px] font-bold text-subtle"
                            >
                                /
                            </kbd>
                        )
                    ) : (
                        <button
                            type="submit"
                            aria-label="Cari"
                            className="inline-flex h-8 items-center justify-center rounded-full bg-brand px-3.5 text-xs font-bold text-white transition hover:bg-brand-strong"
                        >
                            Cari
                        </button>
                    )}
                </div>
            </form>

            {showDropdown && (
                <div
                    id="educart-search-suggestions"
                    role="listbox"
                    aria-label="Saran pencarian"
                    className="absolute top-[calc(100%+6px)] right-0 left-0 z-50 max-h-[75vh] overflow-y-auto rounded-[22px] border border-line bg-white p-2 text-ink shadow-[0_16px_40px_rgba(15,23,42,0.14)]"
                >
                    {loading && (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs text-subtle">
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
                                        <span className="flex items-center gap-1.5 text-xs font-medium text-subtle">
                                            <Clock
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Pencarian Terakhir
                                        </span>
                                        <button
                                            type="button"
                                            onClick={clearAllRecent}
                                            className="text-xs font-medium text-brand hover:underline"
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
                                                        'flex cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-sm transition-colors',
                                                        selected
                                                            ? 'bg-brand/10 text-brand'
                                                            : 'text-ink hover:bg-canvas',
                                                    )}
                                                >
                                                    <span className="flex min-w-0 items-center gap-2.5 truncate">
                                                        <Clock
                                                            className="size-3.5 shrink-0 text-subtle"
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
                                                        className="flex size-6 shrink-0 items-center justify-center rounded-[5px] text-subtle hover:bg-line hover:text-ink"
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
                                <div className="space-y-2 border-t border-line/50 pt-2.5">
                                    <p className="flex items-center gap-1.5 px-2 text-xs font-medium text-subtle">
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
                                                    className="inline-flex items-center gap-1 rounded-[980px] bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-brand/10 hover:text-brand"
                                                >
                                                    {category.name}
                                                </button>
                                            ),
                                        )}
                                    </div>
                                </div>
                            )}

                            {(data?.trending_products.length ?? 0) > 0 && (
                                <div className="space-y-1 border-t border-line/50 pt-2.5">
                                    <p className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-subtle">
                                        <Flame
                                            className="size-3.5 text-[#D97706]"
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
                                                    'flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-sm transition-colors',
                                                    selected
                                                        ? 'bg-brand/10 text-brand'
                                                        : 'text-ink hover:bg-canvas',
                                                )}
                                            >
                                                <Search
                                                    className="size-3.5 shrink-0 text-subtle"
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
                                <div className="space-y-0.5 border-t border-line/50 pt-2">
                                    <p className="px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] text-subtle uppercase">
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
                                                    'flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-sm transition-colors',
                                                    selected
                                                        ? 'bg-brand/10 text-brand'
                                                        : 'text-ink hover:bg-canvas',
                                                )}
                                            >
                                                <Tag
                                                    className="size-3.5 shrink-0 text-brand"
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">
                                                    Cari di kategori{' '}
                                                    <span className="font-semibold text-brand">
                                                        {category.name}
                                                    </span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {(data?.products.length ?? 0) > 0 && (
                                <div className="space-y-0.5 border-t border-line/50 pt-2">
                                    <p className="px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] text-subtle uppercase">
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
                                    <p className="px-3 py-2 text-xs text-subtle">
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
                                            'flex w-full items-center justify-between rounded-[8px] border-t border-line/50 px-3 py-2.5 text-left text-xs font-medium transition-colors',
                                            selected
                                                ? 'bg-brand/10 text-brand'
                                                : 'text-brand hover:bg-canvas',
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
                'flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left transition-colors',
                selected
                    ? 'bg-brand/10 text-brand'
                    : 'text-ink hover:bg-canvas',
            )}
        >
            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-canvas">
                {imgSrc ? (
                    <img
                        src={imgSrc}
                        alt=""
                        className="size-full object-cover"
                    />
                ) : (
                    <Package
                        className="size-4 text-subtle"
                        aria-hidden="true"
                    />
                )}
            </div>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                    <HighlightedMatch text={product.name} query={query} />
                </p>
                <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-brand tabular-nums">
                        {formatRupiah(product.price)}
                    </span>
                    {product.is_pre_order && (
                        <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-brand uppercase">
                            PO
                        </span>
                    )}
                    <span className="truncate text-subtle">
                        · {product.category_name}
                    </span>
                </div>
            </div>
        </button>
    );
}
