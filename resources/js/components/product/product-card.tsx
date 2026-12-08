import { Link, router, usePage } from '@inertiajs/react';
import { Heart, Package, Plus, Star } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { formatRupiah } from '@/lib/format';
import { resolvePreOrderStatus } from '@/lib/pre-order';
import type { PreOrderStatus } from '@/lib/pre-order';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { login } from '@/routes';
import { store as storeCartItem } from '@/routes/cart/items';
import { show as catalogShow } from '@/routes/catalog';
import { toggle as wishlistToggle } from '@/routes/wishlist';
import type { Auth } from '@/types';

type ReviewSummary = {
    average: number;
    count: number;
};

export type ProductCardProduct = {
    id: number;
    name: string;
    slug: string;
    description: string;
    price: number;
    original_price: number | null;
    stock: number;
    has_variants?: boolean;
    is_pre_order: boolean;
    fulfillment_type: {
        code: 'ready_stock' | 'pre_order';
        label: string;
    };
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_status?: PreOrderStatus | null;
    pre_order_min_quantity: number | null;
    pre_order_note: string | null;
    image: string | null;
    seller: {
        id: number;
        name: string;
    } | null;
    owner: {
        id: number | null;
        name: string | null;
        type: 'seller' | 'up_jurusan' | null;
    };
    category: {
        id: number;
        name: string;
        slug: string;
    };
    review_summary: ReviewSummary | null;
    sold_count: number | null;
    is_wishlisted: boolean;
};

type ProductCardProps = {
    product: ProductCardProduct;
    onWishlistToggle?: (product: ProductCardProduct, next: boolean) => void;
    onAddToCart?: (product: ProductCardProduct) => void;
    priority?: boolean;
    className?: string;
};

export function ProductCard({
    product,
    onWishlistToggle,
    onAddToCart,
    priority = false,
    className,
}: ProductCardProps) {
    const pageProps = usePage().props as unknown as { auth: Auth };
    const auth = pageProps.auth;
    const isGuest = !auth?.user;
    const isBuyer =
        auth?.user?.role === 'buyer' || auth?.user?.role === 'seller';
    const preOrderStatus = resolvePreOrderStatus(product);
    const isPreOrderClosed = preOrderStatus === 'closed';
    const isOutOfStock = !product.is_pre_order && product.stock <= 0;
    const notPurchasable = isOutOfStock || isPreOrderClosed;

    const src = productImageUrl(product.image);
    const [imgError, setImgError] = useState(false);
    const [wishlisted, setWishlisted] = useState<boolean>(
        product.is_wishlisted,
    );
    const [syncedWishlisted, setSyncedWishlisted] = useState(
        product.is_wishlisted,
    );
    const [wishlistLoading, setWishlistLoading] = useState(false);
    const [cartLoading, setCartLoading] = useState(false);

    if (syncedWishlisted !== product.is_wishlisted) {
        setSyncedWishlisted(product.is_wishlisted);
        setWishlisted(product.is_wishlisted);
    }

    const showImage = src && !imgError;

    const discountPercent =
        product.original_price !== null &&
        product.original_price > product.price
            ? Math.round(
                  ((product.original_price - product.price) /
                      product.original_price) *
                      100,
              )
            : null;

    const hasRating =
        product.review_summary !== null && product.review_summary.count > 0;
    const hasSold = product.sold_count !== null && product.sold_count > 0;
    const showOriginal =
        product.original_price !== null &&
        product.original_price > product.price;

    const handleWishlist = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (onWishlistToggle) {
            const next = !wishlisted;
            setWishlisted(next);
            onWishlistToggle(product, next);

            return;
        }

        if (isGuest) {
            router.visit(login().url);

            return;
        }

        const next = !wishlisted;
        setWishlisted(next);
        setWishlistLoading(true);

        router.post(
            wishlistToggle(product.slug).url,
            {},
            {
                preserveScroll: true,
                preserveUrl: true,
                onSuccess: () => {
                    toast.success(
                        next
                            ? 'Ditambahkan ke wishlist'
                            : 'Dihapus dari wishlist',
                    );
                },
                onError: () => {
                    setWishlisted(!next);
                    toast.error('Gagal memperbarui wishlist');
                },
                onFinish: () => setWishlistLoading(false),
            },
        );
    };

    const defaultQuantity = product.pre_order_min_quantity ?? 1;

    const handleAddToCart = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (onAddToCart) {
            onAddToCart(product);

            return;
        }

        if (notPurchasable) {
            return;
        }

        if (isGuest) {
            router.visit(login().url);

            return;
        }

        if (!isBuyer) {
            toast.error('Fitur keranjang hanya tersedia untuk pembeli.');

            return;
        }

        setCartLoading(true);
        router.post(
            storeCartItem(product.slug).url,
            { quantity: defaultQuantity },
            {
                preserveScroll: true,
                preserveUrl: true,
                onSuccess: () => {
                    toast.success('Produk ditambahkan ke keranjang');
                },
                onError: (errors) => {
                    const msg =
                        (errors as Record<string, string>)?.quantity ??
                        'Gagal menambahkan ke keranjang';
                    toast.error(msg);
                },
                onFinish: () => setCartLoading(false),
            },
        );
    };

    const addLabel = isOutOfStock
        ? 'Stok habis'
        : isPreOrderClosed
          ? 'Pre-order ditutup'
          : `Tambah ${product.name} ke keranjang`;

    return (
        <article
            className={cn(
                'group/card flex h-full flex-col gap-3 rounded-[24px] bg-white p-2 transition-shadow duration-200 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:rounded-[28px] sm:p-2.5',
                className,
            )}
        >
            <div className="relative aspect-[22/17] overflow-hidden rounded-[18px] bg-canvas sm:rounded-[20px]">
                <Link
                    href={catalogShow(product.slug)}
                    className="block size-full focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none focus-visible:ring-inset"
                    aria-label={`Lihat detail ${product.name}`}
                >
                    {showImage ? (
                        <img
                            src={src}
                            alt={product.name}
                            width={440}
                            height={340}
                            loading={priority ? 'eager' : 'lazy'}
                            fetchPriority={priority ? 'high' : undefined}
                            decoding="async"
                            onError={() => setImgError(true)}
                            className="size-full object-cover transition-transform duration-300 ease-out group-hover/card:scale-[1.03] motion-reduce:transform-none"
                        />
                    ) : (
                        <div className="flex size-full items-center justify-center bg-canvas text-subtle">
                            <Package className="size-9" aria-hidden="true" />
                        </div>
                    )}
                </Link>

                {product.is_pre_order && (
                    <Badge
                        variant={isPreOrderClosed ? 'destructive' : 'default'}
                        className={cn(
                            'pointer-events-none absolute top-2 left-2',
                            !isPreOrderClosed && 'bg-brand-soft',
                        )}
                    >
                        {isPreOrderClosed
                            ? 'PO ditutup'
                            : `Pre-order ${product.pre_order_estimate_days} hari`}
                    </Badge>
                )}

                <button
                    type="button"
                    onClick={handleWishlist}
                    disabled={wishlistLoading}
                    aria-label={
                        wishlisted
                            ? `Hapus ${product.name} dari wishlist`
                            : `Simpan ${product.name} ke wishlist`
                    }
                    aria-pressed={wishlisted}
                    className={cn(
                        'absolute top-2 right-2 flex size-9 items-center justify-center rounded-full bg-white transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60',
                        wishlisted
                            ? 'text-danger'
                            : 'text-subtle hover:text-danger',
                    )}
                >
                    <Heart
                        className={cn(
                            'size-4',
                            wishlisted && 'fill-danger text-danger',
                        )}
                        aria-hidden="true"
                    />
                </button>

                {(isOutOfStock || isPreOrderClosed) && (
                    <div className="pointer-events-none absolute inset-x-2 bottom-2 rounded-full bg-ink/85 px-2.5 py-1 text-center text-[11px] font-bold text-white">
                        {isOutOfStock ? 'Stok habis' : 'Pre-order ditutup'}
                    </div>
                )}
            </div>

            <div className="flex flex-1 flex-col gap-1 px-1 sm:px-1.5">
                <p className="truncate text-[11px] font-semibold text-subtle">
                    {product.owner.name ?? 'Toko Sekolah'}
                </p>
                <Link
                    href={catalogShow(product.slug)}
                    className="rounded-[6px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <h3 className="line-clamp-2 text-sm leading-5 font-bold text-ink sm:text-[15px]">
                        {product.name}
                    </h3>
                </Link>

                {(hasRating || hasSold) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-subtle">
                        {hasRating && (
                            <span className="inline-flex items-center gap-1">
                                <Star
                                    className="size-3 fill-[#F59E0B] text-[#F59E0B]"
                                    aria-hidden="true"
                                />
                                <span className="font-bold text-ink tabular-nums">
                                    {product.review_summary!.average.toFixed(1)}
                                </span>
                                <span className="tabular-nums">
                                    ({product.review_summary!.count})
                                </span>
                            </span>
                        )}
                        {hasRating && hasSold && (
                            <span aria-hidden="true">·</span>
                        )}
                        {hasSold && (
                            <span className="tabular-nums">
                                {product.sold_count} terjual
                            </span>
                        )}
                    </div>
                )}
            </div>

            <div className="mt-auto flex items-center gap-2 pl-1 sm:pl-1.5">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-ink tabular-nums sm:text-[15px]">
                        {product.has_variants && (
                            <span className="mr-1 text-[11px] font-semibold text-subtle">
                                mulai
                            </span>
                        )}
                        {formatRupiah(product.price)}
                    </p>
                    {showOriginal && (
                        <p className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-subtle tabular-nums line-through">
                                {formatRupiah(product.original_price!)}
                            </span>
                            {discountPercent !== null && (
                                <span className="font-bold text-danger">
                                    -{discountPercent}%
                                </span>
                            )}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    disabled={notPurchasable || cartLoading}
                    onClick={handleAddToCart}
                    aria-label={addLabel}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:bg-line disabled:text-subtle"
                >
                    {cartLoading ? (
                        <span
                            className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                            aria-hidden="true"
                        />
                    ) : (
                        <Plus className="size-4" aria-hidden="true" />
                    )}
                </button>
            </div>
        </article>
    );
}
