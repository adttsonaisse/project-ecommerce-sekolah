export const RECENT_SEARCHES_KEY = 'educart_recent_searches';
export const MAX_RECENT_SEARCHES = 6;

export type SuggestionCategory = {
    id: number;
    name: string;
    slug: string;
    products_count?: number;
};

export type SuggestionProduct = {
    id: number;
    name: string;
    slug: string;
    price: number;
    original_price: number | null;
    image: string | null;
    is_pre_order: boolean;
    category_name: string;
};

export type SuggestionPayload = {
    query: string;
    keywords: string[];
    categories: SuggestionCategory[];
    products: SuggestionProduct[];
    popular_categories: SuggestionCategory[];
    trending_products: SuggestionProduct[];
};

export function readRecentSearches(): string[] {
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

export function writeRecentSearches(items: string[]): void {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items));
    } catch {
        // Ignore storage errors in private browsing modes.
    }
}

export function saveRecentSearch(term: string): string[] {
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
