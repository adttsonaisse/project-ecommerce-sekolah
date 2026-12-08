/** "TRX-20261206225401-AB12" → "#AB12", the short code the SmeCart frames show. */
export function shortOrderCode(code: string): string {
    const match = /^TRX-\d{8,14}-([A-Z0-9]+)$/.exec(code);

    if (match) {
        return `#${match[1]}`;
    }

    return code.startsWith('TRX-') ? `#${code.slice(4)}` : code;
}

/** Shortens every TRX order code inside free text, e.g. notification titles. */
export function shortenOrderCodes(text: string): string {
    return text.replace(/#?TRX-\d{8,14}-[A-Z0-9]+/g, (code) =>
        shortOrderCode(code.replace(/^#/, '')),
    );
}
