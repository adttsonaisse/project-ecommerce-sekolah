import { Link, router, usePage } from '@inertiajs/react';
import { Heart, Package, ShoppingCart, Star, Store } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatRupiah } from '@/lib/format';
import { resolvePreOrderStatus } from '@/lib/pre-order';
import type { PreOrderStatus } from '@/lib/pre-order';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { login } from '@/routes';
import { store as storeCartItem } from '@/routes/cart/items';
import { show as catalogShow } from '@/routes/catalog';
import { confirm as checkoutConfirm } from '@/routes/checkout';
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
    onBuyNow?: (product: ProductCardProduct) => void;
    priority?: boolean;
    className?: string;
};

export function ProductCard({
    product,
    onWishlistToggle,
    onAddToCart,
    onBuyNow,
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

    const handleBuyNow = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (onBuyNow) {
            onBuyNow(product);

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
            toast.error('Fitur beli langsung hanya tersedia untuk pembeli.');

            return;
        }

        router.visit(
            checkoutConfirm({
                query: {
                    product: product.slug,
                    quantity: defaultQuantity,
                },
            }).url,
        );
    };

    return (
        <article
            className={cn(
                'group/card flex h-full flex-col overflow-hidden rounded-[12px] border border-[#d2d2d7]/55 bg-white transition-[box-shadow,border-color] duration-200 hover:border-[#d2d2d7] hover:shadow-[0_10px_28px_rgba(0,0,0,0.08)]',
                className,
            )}
        >
            <div className="relative aspect-square overflow-hidden bg-[#f5f5f7]">
                <Link
                    href={catalogShow(product.slug)}
                    className="block size-full focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none focus-visible:ring-inset"
                    aria-label={`Lihat detail ${product.name}`}
                >
                    {showImage ? (
                        <img
                            src={src}
                            alt={product.name}
                            width={400}
                            height={400}
                            loading={priority ? 'eager' : 'lazy'}
                            fetchPriority={priority ? 'high' : undefined}
                            decoding="async"
                            onError={() => setImgError(true)}
                            className="size-full object-cover transition-transform duration-300 ease-out group-hover/card:scale-[1.03] motion-reduce:transform-none"
                        />
                    ) : (
                        <div className="flex size-full items-center justify-center bg-[#f5f5f7] text-[#6e6e73]">
                            <Package className="size-9" aria-hidden="true" />
                        </div>
                    )}
                </Link>

                {product.is_pre_order && (
                    <Badge
                        variant={isPreOrderClosed ? 'destructive' : 'warning'}
                        className="pointer-events-none absolute top-2.5 left-2.5"
                    >
                        {isPreOrderClosed
                            ? 'PO ditutup'
                            : `Pre-Order ${product.pre_order_estimate_days} hari`}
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
                        'absolute top-2.5 right-2.5 flex size-10 items-center justify-center rounded-full border-0 bg-white/85 backdrop-blur-md transition-colors focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none disabled:opacity-60 sm:size-9',
                        wishlisted
                            ? 'bg-[#ff3b30]/12 text-[#c92a22]'
                            : 'text-[#6e6e73] hover:text-[#ff3b30]',
                    )}
                >
                    <Heart
                        className={cn(
                            'size-4',
                            wishlisted && 'fill-[#ff3b30] text-[#ff3b30]',
                        )}
                        aria-hidden="true"
                    />
                </button>

                {isOutOfStock && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/75 px-2.5 py-1.5 text-center text-[11px] font-semibold tracking-[0.04em] text-white uppercase backdrop-blur-sm">
                        Stok habis
                    </div>
                )}
                {isPreOrderClosed && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#ff3b30]/90 px-2.5 py-1.5 text-center text-[11px] font-semibold tracking-[0.04em] text-white uppercase backdrop-blur-sm">
                        Pre-Order ditutup
                    </div>
                )}
            </div>

            <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#6e6e73]">
                    <span className="truncate font-medium">
                        {product.category.name}
                    </span>
                    {!product.is_pre_order && !isOutOfStock && (
                        <span className="shrink-0 font-medium text-[#1b7432] tabular-nums">
                            Stok {product.stock}
                        </span>
                    )}
                </div>

                <Link
                    href={catalogShow(product.slug)}
                    className="rounded-[6px] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                >
                    <h3 className="line-clamp-2 font-heading text-[15px] leading-5 font-semibold tracking-[-0.018em] text-[#1d1d1f]">
                        {product.name}
                    </h3>
                </Link>

                {(hasRating || hasSold) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6e6e73]">
                        {hasRating && (
                            <span className="inline-flex items-center gap-1">
                                <Star
                                    className="size-3.5 fill-[#ff9500] text-[#ff9500]"
                                    aria-hidden="true"
                                />
                                <span className="font-semibold text-[#1d1d1f] tabular-nums">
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
                                Terjual {product.sold_count}
                            </span>
                        )}
                    </div>
                )}

                <div className="space-y-0.5 pt-0.5">
                    <p className="font-heading text-base font-semibold tracking-[-0.021em] text-[#1d1d1f] tabular-nums">
                        {formatRupiah(product.price)}
                    </p>
                    {showOriginal && (
                        <p className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-[#6e6e73] tabular-nums line-through">
                                {formatRupiah(product.original_price!)}
                            </span>
                            {discountPercent !== null && (
                                <span className="rounded-full bg-[#ff3b30]/12 px-2 py-0.5 text-[10px] font-semibold text-[#c92a22]">
                                    -{discountPercent}%
                                </span>
                            )}
                        </p>
                    )}
                </div>

                <div className="mt-auto space-y-2.5 border-t border-[#d2d2d7]/50 pt-2.5">
                    <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-[#6e6e73]">
                        <Store
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="truncate">
                            {product.owner.name ?? 'Toko Sekolah'}
                        </span>
                    </p>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            disabled={notPurchasable || cartLoading}
                            onClick={handleAddToCart}
                            className="size-10 shrink-0 rounded-[8px] border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#e8e8ed]"
                            aria-label={
                                isOutOfStock
                                    ? 'Stok habis'
                                    : isPreOrderClosed
                                      ? 'Pre-order ditutup'
                                      : `Tambah ${product.name} ke keranjang`
                            }
                        >
                            {cartLoading ? (
                                <span
                                    className="size-4 animate-spin rounded-full border-2 border-[#d2d2d7] border-t-[#1d1d1f]"
                                    aria-hidden="true"
                                />
                            ) : (
                                <ShoppingCart
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                        </Button>
                        <Button
                            type="button"
                            disabled={notPurchasable}
                            onClick={handleBuyNow}
                            className="h-10 flex-1 rounded-[980px] px-4 text-xs font-medium sm:text-sm"
                            aria-label={
                                isOutOfStock
                                    ? 'Stok habis'
                                    : isPreOrderClosed
                                      ? 'Pre-order ditutup'
                                      : `Beli ${product.name} sekarang`
                            }
                        >
                            Beli
                        </Button>
                    </div>
                </div>
            </div>
        </article>
    );
}
