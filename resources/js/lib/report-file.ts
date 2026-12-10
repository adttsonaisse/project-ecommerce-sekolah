type Cell = string | number;

export type ReportTable = {
    title: string;
    head: string[];
    rows: Cell[][];
};

function csvCell(value: Cell) {
    const text = String(value);
    // Spreadsheets run text that starts like a formula.
    const safe =
        typeof value === 'string' && /^[=+\-@\t\r]/.test(text)
            ? `'${text}`
            : text;

    return `"${safe.replace(/"/g, '""')}"`;
}

/** Saves report tables as one CSV file that Excel opens. */
export function downloadReportCsv(name: string, tables: ReportTable[]) {
    const lines = tables.flatMap((table) => [
        [table.title],
        table.head,
        ...table.rows,
        [],
    ]);
    const url = URL.createObjectURL(
        new Blob(
            ['﻿', lines.map((row) => row.map(csvCell).join(',')).join('\n')],
            { type: 'text/csv;charset=utf-8' },
        ),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

const escapeHtml = (value: Cell) =>
    String(value).replace(
        /[&<>"']/g,
        (char) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[char] ?? char,
    );

/** Opens the print sheet, where the browser saves the report as a PDF. */
export function printReportPdf(
    title: string,
    subtitle: string,
    tables: ReportTable[],
) {
    const sheet = window.open('', '_blank', 'width=820,height=900');

    if (!sheet) {
        return;
    }

    const row = (tag: 'th' | 'td', cells: Cell[]) =>
        `<tr>${cells.map((cell) => `<${tag}>${escapeHtml(cell)}</${tag}>`).join('')}</tr>`;
    const body = tables
        .map(
            (table) =>
                `<h2>${escapeHtml(table.title)}</h2><table><thead>${row('th', table.head)}</thead><tbody>${table.rows.map((cells) => row('td', cells)).join('')}</tbody></table>`,
        )
        .join('');

    sheet.document
        .write(`<!doctype html><html><head><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;color:#0F172A;padding:32px}h1{font-size:24px;margin:0}
p{color:#64748B;margin:4px 0 24px}h2{font-size:15px;margin:24px 0 8px}table{width:100%;border-collapse:collapse;font-size:12px}
th{text-align:left;color:#64748B;font-weight:700;border-bottom:1px solid #E2E8F0;padding:6px 4px}
td{padding:6px 4px;border-bottom:1px solid #F1F5F9}</style></head><body>
<h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p>${body}
<script>window.onload=function(){window.print()}</script></body></html>`);
    sheet.document.close();
}
