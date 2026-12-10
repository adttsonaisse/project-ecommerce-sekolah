import { Link } from '@inertiajs/react';
import {
    ClipboardCheck,
    Copy,
    Eye,
    MoreHorizontal,
    Star,
    Store,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminProduct } from '@/components/admin/product-quick-view';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { show as catalogShow } from '@/routes/catalog';

/** SmeCart "SA Products · Row Menu". */
export function ProductRowMenu({
    product,
    onQuickView,
}: {
    product: AdminProduct;
    onQuickView: () => void;
}) {
    const live = product.status.code === 'approved';
    const href = catalogShow.url(product.slug);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={`Menu ${product.name}`}
                className="grid size-9 shrink-0 place-items-center rounded-full text-subtle transition-colors outline-none hover:bg-white hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/35"
            >
                <MoreHorizontal className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuItem onSelect={onQuickView}>
                    <Eye aria-hidden="true" />
                    Lihat cepat
                </DropdownMenuItem>
                {product.status.code === 'pending' && (
                    <DropdownMenuItem asChild>
                        <Link href="/admin/products/moderation">
                            <ClipboardCheck aria-hidden="true" />
                            Tinjau produk
                        </Link>
                    </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                    <Link
                        href={`/admin/products?q=${encodeURIComponent(product.seller.name)}`}
                    >
                        <Store aria-hidden="true" />
                        Produk penjual ini
                    </Link>
                </DropdownMenuItem>
                {live && (
                    <>
                        <DropdownMenuItem asChild>
                            <Link href={href}>
                                <Star aria-hidden="true" />
                                Lihat ulasan
                                <span className="ml-auto text-[11px] font-medium text-subtle">
                                    {product.rating.count}
                                </span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => {
                                navigator.clipboard
                                    .writeText(
                                        new URL(href, window.location.origin)
                                            .href,
                                    )
                                    .then(
                                        () =>
                                            toast.success(
                                                'Tautan produk disalin.',
                                            ),
                                        () =>
                                            toast.error(
                                                'Tautan gagal disalin.',
                                            ),
                                    );
                            }}
                        >
                            <Copy aria-hidden="true" />
                            Salin tautan produk
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
