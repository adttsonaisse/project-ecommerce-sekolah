import { Link } from '@inertiajs/react';
import { Check, ExternalLink, Package, Pencil, Star, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { WorkspaceStatusBadge } from '@/components/workspace';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { show as catalogShow } from '@/routes/catalog';

export type AdminProduct = {
    id: number;
    name: string;
    slug: string;
    description: string;
    image: string | null;
    price: number;
    stock: number;
    order_items_count: number;
    sold_quantity: number;
    revenue: number;
    rating: { average: number; count: number };
    rejection_reason: string | null;
    owner_type: 'seller' | 'up_jurusan';
    created_at: string | null;
    updated_at: string | null;
    status: {
        code: 'draft' | 'pending' | 'approved' | 'rejected';
        label: string;
    };
    seller: { id: number; name: string; email: string };
    category: { id: number; name: string; slug: string };
};

const formatDay = (value: string) =>
    new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
        new Date(value),
    );

const formatShortRupiah = (value: number) =>
    value >= 1_000_000
        ? `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value / 1_000_000)} jt`
        : formatRupiah(value);

const formatRating = (value: number) =>
    value.toLocaleString('id-ID', { minimumFractionDigits: 1 });

/** SmeCart "SA Products · Quick View". */
export function ProductQuickView({
    product,
    open,
    onOpenChange,
}: {
    product: AdminProduct | undefined;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            {product && (
                <DialogContent variant="drawer">
                    <QuickViewBody product={product} />
                </DialogContent>
            )}
        </Dialog>
    );
}

function QuickViewBody({ product }: { product: AdminProduct }) {
    const image = productImageUrl(product.image);
    const tone = avatarTone(product.seller.id);
    const rated = product.rating.count > 0;
    const edited =
        product.updated_at !== null &&
        product.updated_at !== product.created_at;

    return (
        <>
            <ModalHead
                icon={Package}
                aside={
                    <WorkspaceStatusBadge
                        status={product.status.code}
                        label={product.status.label}
                    />
                }
            >
                <DialogTitle>Detail produk</DialogTitle>
                <DialogDescription>
                    PRD-{String(product.id).padStart(5, '0')}
                    {product.created_at &&
                        ` · terdaftar ${formatDay(product.created_at)}`}
                </DialogDescription>
            </ModalHead>

            <div className="flex gap-4">
                <div className="grid h-[148px] w-[112px] shrink-0 place-items-center overflow-hidden rounded-[20px] bg-canvas text-subtle sm:h-[200px] sm:w-[150px]">
                    {image ? (
                        <img
                            src={image}
                            alt={product.name}
                            className="size-full object-cover"
                        />
                    ) : (
                        <Package className="size-8" aria-hidden="true" />
                    )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                    <p className="text-xs font-bold text-brand">
                        {product.category.name}
                    </p>
                    <p className="font-heading text-lg leading-tight font-extrabold text-ink sm:text-[22px]">
                        {product.name}
                    </p>
                    <p className="text-base font-extrabold text-ink tabular-nums sm:text-lg">
                        {formatRupiah(product.price)}
                    </p>
                    <div className="flex items-center gap-2.5 py-1.5">
                        <span
                            className="grid size-8 shrink-0 place-items-center rounded-full text-xs font-extrabold"
                            style={{
                                backgroundColor: tone.background,
                                color: tone.color,
                            }}
                            aria-hidden="true"
                        >
                            {initialsOf(product.seller.name)}
                        </span>
                        <span className="min-w-0">
                            <span className="block truncate text-[13px] font-bold text-ink">
                                {product.seller.name}
                            </span>
                            <span className="block truncate text-[11px] font-medium text-subtle">
                                {product.owner_type === 'seller'
                                    ? product.seller.email
                                    : 'Unit produksi'}
                            </span>
                        </span>
                    </div>
                    <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                                key={star}
                                className={cn(
                                    'size-3.5',
                                    star <= Math.round(product.rating.average)
                                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                                        : 'fill-line text-line',
                                )}
                                aria-hidden="true"
                            />
                        ))}
                        <span className="ml-1 text-xs font-semibold text-ink">
                            {rated
                                ? `${formatRating(product.rating.average)} · ${product.rating.count} ulasan`
                                : 'Belum ada ulasan'}
                        </span>
                    </div>
                </div>
            </div>

            <dl className="flex justify-between gap-3 rounded-[20px] bg-canvas px-[18px] py-3.5">
                {[
                    ['Stok', `${product.stock} pcs`],
                    ['Terjual', String(product.sold_quantity)],
                    ['Omzet', formatShortRupiah(product.revenue)],
                    [
                        'Rating',
                        rated ? formatRating(product.rating.average) : '–',
                    ],
                ].map(([label, value]) => (
                    <div key={label} className="flex min-w-0 flex-col gap-0.5">
                        <dt className="text-[11px] font-medium text-subtle">
                            {label}
                        </dt>
                        <dd className="text-[13px] font-extrabold text-ink tabular-nums">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>

            <p className="text-[13px] leading-5 font-medium whitespace-pre-line text-subtle">
                {product.description}
            </p>

            {product.status.code === 'rejected' && product.rejection_reason && (
                <ModalNotice icon={X} tone="danger">
                    Ditolak: {product.rejection_reason}
                </ModalNotice>
            )}

            <section className="flex flex-col gap-3">
                <h3 className="font-heading text-sm font-extrabold text-ink">
                    Aktivitas
                </h3>
                {edited && product.updated_at && (
                    <Activity
                        icon={Pencil}
                        text="Terakhir diubah"
                        date={product.updated_at}
                    />
                )}
                {product.created_at && (
                    <Activity
                        icon={Check}
                        text={`Didaftarkan oleh ${product.seller.name}`}
                        date={product.created_at}
                    />
                )}
            </section>

            <DialogFooter>
                <Button asChild variant="outline">
                    <Link
                        href={`/admin/products?q=${encodeURIComponent(product.seller.name)}`}
                    >
                        Produk penjual ini
                    </Link>
                </Button>
                {product.status.code === 'pending' && (
                    <Button asChild>
                        <Link href="/admin/products/moderation">
                            Tinjau produk
                        </Link>
                    </Button>
                )}
                {product.status.code === 'approved' && (
                    <Button asChild>
                        <Link href={catalogShow.url(product.slug)}>
                            <ExternalLink
                                className="size-4"
                                aria-hidden="true"
                            />
                            Buka di katalog
                        </Link>
                    </Button>
                )}
            </DialogFooter>
        </>
    );
}

function Activity({
    icon: Icon,
    text,
    date,
}: {
    icon: LucideIcon;
    text: string;
    date: string;
}) {
    return (
        <div className="flex items-center gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-canvas text-ink">
                <Icon className="size-3.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 text-xs font-semibold text-ink">
                {text}
            </span>
            <span className="text-[11px] font-medium text-subtle">
                {formatDay(date)}
            </span>
        </div>
    );
}
