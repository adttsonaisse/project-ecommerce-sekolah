export function getCsrfHeaders(): Record<string, string> {
    if (typeof document === 'undefined') {
        return {};
    }

    const headers: Record<string, string> = {};

    const xsrfCookie = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='));

    if (xsrfCookie) {
        const rawValue = xsrfCookie.split('=').slice(1).join('=');
        headers['X-XSRF-TOKEN'] = decodeURIComponent(rawValue);
    }

    const metaToken = document
        .querySelector('meta[name="csrf-token"]')
        ?.getAttribute('content');

    if (metaToken) {
        headers['X-CSRF-TOKEN'] = metaToken;
    }

    return headers;
}
