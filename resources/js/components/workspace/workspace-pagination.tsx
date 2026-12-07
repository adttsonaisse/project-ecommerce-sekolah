import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PaginationLinkItem = {
    url: string | null;
    label: string;
    active: boolean;
};

type WorkspacePaginationProps = {
    links?: PaginationLinkItem[];
    prevUrl?: string | null;
    nextUrl?: string | null;
    currentPage?: number;
    lastPage?: number;
    from?: number | null;
    to?: number | null;
    total?: number;
    itemLabel?: string;
    onNavigate?: (url: string) => void;
    className?: string;
};

function cleanPageLabel(label: string): string {
    return label
        .replace(/&laquo;|&raquo;|<[^>]*>/g, '')
        .replace(/Previous/i, 'Sebelumnya')
        .replace(/Next/i, 'Berikutnya')
        .trim();
}

export function WorkspacePagination({
    links,
    prevUrl,
    nextUrl,
    currentPage,
    lastPage,
    from,
    to,
    total,
    itemLabel = 'data',
    onNavigate,
    className,
}: WorkspacePaginationProps) {
    const hasPaginator =
        (lastPage !== undefined && lastPage > 1) ||
        Boolean(prevUrl || nextUrl) ||
        Boolean(links && links.length > 3);

    if (!hasPaginator && total === undefined) {
        return null;
    }

    const summaryText =
        total !== undefined && total > 0 && from && to
            ? `Menampilkan ${from} sampai ${to} dari ${total} ${itemLabel}`
            : currentPage && lastPage
              ? `Halaman ${currentPage} dari ${lastPage}`
              : total === 0
                ? `Belum ada ${itemLabel}`
                : null;

    if (!hasPaginator) {
        if (!summaryText) {
            return null;
        }

        return (
            <div
                className={cn(
                    'flex items-center justify-between text-sm text-[#6e6e73] tabular-nums',
                    className,
                )}
            >
                <span>{summaryText}</span>
            </div>
        );
    }

    return (
        <nav
            aria-label="Navigasi halaman"
            className={cn(
                'flex flex-col gap-3 border-t border-[#d2d2d7]/60 pt-4 sm:flex-row sm:items-center sm:justify-between',
                className,
            )}
        >
            {summaryText && (
                <p className="text-sm text-[#6e6e73] tabular-nums">
                    {summaryText}
                </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
                {links && links.length > 0 ? (
                    links.map((link, index) => {
                        const text = cleanPageLabel(link.label);
                        const isPrev =
                            index === 0 || text.toLowerCase() === 'sebelumnya';
                        const isNext =
                            index === links.length - 1 ||
                            text.toLowerCase() === 'berikutnya';

                        if (!link.url) {
                            return (
                                <Button
                                    key={`${text}-${index}`}
                                    type="button"
                                    variant={
                                        link.active ? 'default' : 'outline'
                                    }
                                    size="sm"
                                    disabled
                                    className="min-w-11 px-3 tabular-nums sm:min-w-9"
                                >
                                    {isPrev ? (
                                        <>
                                            <ChevronLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            <span className="sr-only sm:not-sr-only">
                                                Sebelumnya
                                            </span>
                                        </>
                                    ) : isNext ? (
                                        <>
                                            <span className="sr-only sm:not-sr-only">
                                                Berikutnya
                                            </span>
                                            <ChevronRight
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </>
                                    ) : (
                                        text
                                    )}
                                </Button>
                            );
                        }

                        if (onNavigate) {
                            return (
                                <Button
                                    key={`${text}-${index}`}
                                    type="button"
                                    variant={
                                        link.active ? 'default' : 'outline'
                                    }
                                    size="sm"
                                    aria-current={
                                        link.active ? 'page' : undefined
                                    }
                                    onClick={() => onNavigate(link.url!)}
                                    className="min-w-11 px-3 tabular-nums sm:min-w-9"
                                >
                                    {isPrev ? (
                                        <>
                                            <ChevronLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            <span className="sr-only sm:not-sr-only">
                                                Sebelumnya
                                            </span>
                                        </>
                                    ) : isNext ? (
                                        <>
                                            <span className="sr-only sm:not-sr-only">
                                                Berikutnya
                                            </span>
                                            <ChevronRight
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </>
                                    ) : (
                                        text
                                    )}
                                </Button>
                            );
                        }

                        return (
                            <Button
                                key={`${text}-${index}`}
                                asChild
                                variant={link.active ? 'default' : 'outline'}
                                size="sm"
                                className="min-w-11 px-3 tabular-nums sm:min-w-9"
                            >
                                <Link
                                    href={link.url}
                                    preserveScroll
                                    aria-current={
                                        link.active ? 'page' : undefined
                                    }
                                >
                                    {isPrev ? (
                                        <>
                                            <ChevronLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            <span className="sr-only sm:not-sr-only">
                                                Sebelumnya
                                            </span>
                                        </>
                                    ) : isNext ? (
                                        <>
                                            <span className="sr-only sm:not-sr-only">
                                                Berikutnya
                                            </span>
                                            <ChevronRight
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </>
                                    ) : (
                                        text
                                    )}
                                </Link>
                            </Button>
                        );
                    })
                ) : (
                    <>
                        {prevUrl ? (
                            <Button asChild variant="outline" size="sm">
                                <Link href={prevUrl} preserveScroll>
                                    <ChevronLeft
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Sebelumnya
                                </Link>
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled
                            >
                                <ChevronLeft
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Sebelumnya
                            </Button>
                        )}

                        {nextUrl ? (
                            <Button asChild variant="outline" size="sm">
                                <Link href={nextUrl} preserveScroll>
                                    Berikutnya
                                    <ChevronRight
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled
                            >
                                Berikutnya
                                <ChevronRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Button>
                        )}
                    </>
                )}
            </div>
        </nav>
    );
}
