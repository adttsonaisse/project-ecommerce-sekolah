function hasControlChar(value: string): boolean {
    for (let i = 0; i < value.length; i++) {
        const code = value.charCodeAt(i);

        if (code < 32 || code === 127) {
            return true;
        }
    }

    return false;
}

/**
 * Validate and normalize a server-provided navigation URL so it stays within
 * the application origin (preventing `javascript:` XSS and open redirects).
 */
export function safeInternalHref(
    href: string | null | undefined,
    fallback = '/',
): string {
    if (typeof href !== 'string') {
        return fallback;
    }

    const trimmed = href.trim();

    if (trimmed === '' || hasControlChar(trimmed) || trimmed.includes('\\')) {
        return fallback;
    }

    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        return trimmed;
    }

    if (/^https?:\/\//i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);

            if (
                typeof window !== 'undefined' &&
                parsed.origin === window.location.origin
            ) {
                return `${parsed.pathname}${parsed.search}${parsed.hash}`;
            }
        } catch {
            return fallback;
        }
    }

    return fallback;
}

/**
 * Validate an external or local media URL (blocks `javascript:`, `data:`,
 * protocol-relative `//`, and control characters).
 */
export function safeMediaUrl(url: string | null | undefined): string | null {
    if (typeof url !== 'string') {
        return null;
    }

    const trimmed = url.trim();

    if (trimmed === '' || hasControlChar(trimmed) || trimmed.includes('\\')) {
        return null;
    }

    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
        return trimmed;
    }

    if (/^https?:\/\//i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);

            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                return parsed.toString();
            }
        } catch {
            return null;
        }
    }

    return null;
}
