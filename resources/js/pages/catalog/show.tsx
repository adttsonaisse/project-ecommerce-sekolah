import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    Clock3,
    Heart,
    MapPin,
    Minus,
    Package,
    Plus,
    ShoppingCart,
    Star,
    Store,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { WorkspaceFlashBanner } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import {
    preOrderDeadlineSummary,
    preOrderStatusMeta,
    resolvePreOrderStatus,
} from '@/lib/pre-order';
import type { PreOrderStatus } from '@/lib/pre-order';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { home, login } from '@/routes';
import { store as storeCartItem } from '@/routes/cart/items';
import {
    store as storeReview,
    update as updateReview,
} from '@/routes/catalog/reviews';
import { confirm as checkoutConfirm } from '@/routes/checkout';
import { toggle as wishlistToggle } from '@/routes/wishlist';
import type { Auth } from '@/types';

type ReviewSummary = {
    average: number;
    count: number;
};

type ProductReview = {
    user_name: string;
    rating: number;
    comment: string | null;
    created_at: string | null;
};

type CatalogProduct = {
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
        id: number;
        name: string;
        type: 'seller' | 'up_jurusan';
    };
    category: {
        id: number;
        name: string;
        slug: string;
    };
    pickup_place: {
        id: number;
        name: string;
    } | null;
    review_summary: ReviewSummary | null;
    sold_count: number | null;
    reviews: ProductReview[];
    my_review: {
        rating: number;
        comment: string | null;
        status: {
            code: 'pending' | 'approved' | 'rejected';
            label: string;
        };
        rejection_reason: string | null;
    } | null;
    can_review: boolean;
    has_purchased: boolean;
    is_wishlisted?: boolean;
};

type CatalogShowProps = {
    product: CatalogProduct;
};

type PageProps = {
    auth: Auth;
    flash: {
        success?: string;
        error?: string;
    };
} & SharedPageProps;

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'medium',
          }).format(new Date(value))
        : '-';

export default function CatalogShow({ product }: CatalogShowProps) {
    const { auth, flash } = usePage<PageProps>().props;
    const src = productImageUrl(product.image);
    const [imgError, setImgError] = useState(false);

    const isOutOfStock = !product.is_pre_order && product.stock <= 0;
    const preOrderStatus = resolvePreOrderStatus(product);
    const preOrderMeta =
        preOrderStatus !== null ? preOrderStatusMeta(preOrderStatus) : null;
    const isPreOrderClosed = preOrderStatus === 'closed';
    const notPurchasable = isOutOfStock || isPreOrderClosed;
    const deadlineSummary = product.pre_order_deadline
        ? preOrderDeadlineSummary(product.pre_order_deadline)
        : null;

    const isBuyer = auth.user?.role === 'buyer' || auth.user?.role === 'seller';
    const minQuantity =
        product.is_pre_order && product.pre_order_min_quantity
            ? Math.max(1, product.pre_order_min_quantity)
            : 1;
    const maxQuantity = product.is_pre_order
        ? 1000
        : Math.max(1, product.stock);

    const [quantity, setQuantity] = useState(minQuantity);
    const [wishlisted, setWishlisted] = useState(
        Boolean(product.is_wishlisted),
    );
    const [wishlistLoading, setWishlistLoading] = useState(false);
    const [formRating, setFormRating] = useState(
        product.my_review?.rating ?? 0,
    );
    const [hoveredRating, setHoveredRating] = useState(0);
    const activeRating = hoveredRating > 0 ? hoveredRating : formRating;

    const discountPercent =
        product.original_price !== null &&
        product.original_price > product.price
            ? Math.round(
                  ((product.original_price - product.price) /
                      product.original_price) *
                      100,
              )
            : null;

    const handleWishlistToggle = () => {
        if (!auth.user) {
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

    const buyNowHref = checkoutConfirm({
        query: {
            product: product.slug,
            quantity,
        },
    });

    return (
        <>
            <Head title={product.name} />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 pb-32 sm:px-6 lg:px-8 lg:pb-10">
                {/* Accessible Breadcrumb */}
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-1 text-sm text-[#6e6e73]"
                >
                    <Link
                        href={home()}
                        className="inline-flex min-h-11 items-center rounded-[6px] px-1.5 font-medium hover:text-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none sm:min-h-9"
                    >
                        Beranda
                    </Link>
                    <ChevronRight
                        className="size-4 shrink-0"
                        aria-hidden="true"
                    />
                    <Link
                        href={home({
                            query: { category: product.category.slug },
                        })}
                        className="inline-flex min-h-11 items-center rounded-[6px] px-1.5 font-medium hover:text-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none sm:min-h-9"
                    >
                        {product.category.name}
                    </Link>
                    <ChevronRight
                        className="size-4 shrink-0"
                        aria-hidden="true"
                    />
                    <span
                        className="truncate px-1.5 font-semibold text-[#1d1d1f]"
                        aria-current="page"
                    >
                        {product.name}
                    </span>
                </nav>

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                {/* Main Product Grid */}
                <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start">
                    {/* Product Media */}
                    <div className="overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]">
                        <div className="aspect-square bg-white">
                            {src && !imgError ? (
                                <img
                                    src={src}
                                    alt={product.name}
                                    width={800}
                                    height={800}
                                    fetchPriority="high"
                                    onError={() => setImgError(true)}
                                    className="size-full object-cover"
                                />
                            ) : (
                                <div className="flex size-full items-center justify-center bg-[#f5f5f7] text-[#6e6e73]">
                                    <Package
                                        className="size-16"
                                        aria-hidden="true"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Purchase & Info Column */}
                    <div className="space-y-5 rounded-[12px] border-0 bg-[#f5f5f7] p-5 sm:p-7 lg:sticky lg:top-24">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="default">
                                    {product.category.name}
                                </Badge>
                                {product.is_pre_order ? (
                                    <Badge
                                        variant={
                                            isPreOrderClosed
                                                ? 'destructive'
                                                : 'warning'
                                        }
                                    >
                                        {isPreOrderClosed
                                            ? 'Pre-Order Ditutup'
                                            : `Pre-Order ${product.pre_order_estimate_days} hari`}
                                    </Badge>
                                ) : (
                                    <Badge
                                        variant={
                                            isOutOfStock
                                                ? 'destructive'
                                                : 'success'
                                        }
                                    >
                                        {isOutOfStock
                                            ? 'Stok habis'
                                            : `Stok ${product.stock}`}
                                    </Badge>
                                )}
                            </div>

                            {isBuyer && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    disabled={wishlistLoading}
                                    onClick={handleWishlistToggle}
                                    aria-label={
                                        wishlisted
                                            ? 'Hapus dari wishlist'
                                            : 'Simpan ke wishlist'
                                    }
                                    aria-pressed={wishlisted}
                                    className={cn(
                                        'rounded-full border-[#d2d2d7] bg-white',
                                        wishlisted &&
                                            'border-[#ff3b30]/30 bg-[#ff3b30]/10 text-[#c92a22]',
                                    )}
                                >
                                    <Heart
                                        className={cn(
                                            'size-4',
                                            wishlisted &&
                                                'fill-[#ff3b30] text-[#ff3b30]',
                                        )}
                                        aria-hidden="true"
                                    />
                                </Button>
                            )}
                        </div>

                        {product.is_pre_order &&
                            preOrderStatus !== null &&
                            preOrderMeta && (
                                <div
                                    className={cn(
                                        'rounded-[8px] border-0 border-l-4 bg-white px-4 py-3 text-sm',
                                        isPreOrderClosed
                                            ? 'border-l-[#ff3b30] text-[#c92a22]'
                                            : 'border-l-[#ff9500] text-[#1d1d1f]',
                                    )}
                                >
                                    <p className="font-medium">
                                        {isPreOrderClosed
                                            ? 'Pre-order untuk produk ini sudah ditutup.'
                                            : `Produk pre-order. Estimasi siap dalam ${product.pre_order_estimate_days} hari setelah pesanan dibuat.`}
                                    </p>
                                    {product.pre_order_note && (
                                        <p className="mt-1 text-xs text-[#6e6e73]">
                                            {product.pre_order_note}
                                        </p>
                                    )}
                                    {(deadlineSummary ||
                                        product.pre_order_min_quantity) && (
                                        <p className="mt-1.5 text-xs font-medium text-[#6e6e73]">
                                            {deadlineSummary &&
                                                `Batas PO: ${deadlineSummary}`}
                                            {deadlineSummary &&
                                                product.pre_order_min_quantity &&
                                                ' · '}
                                            {product.pre_order_min_quantity &&
                                                `Minimal ${product.pre_order_min_quantity} item`}
                                        </p>
                                    )}
                                </div>
                            )}

                        <div>
                            <h1 className="font-heading text-2xl leading-[1.15] font-semibold tracking-[-0.025em] text-[#1d1d1f] sm:text-3xl">
                                {product.name}
                            </h1>

                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#6e6e73]">
                                <span className="inline-flex items-center gap-1.5 font-medium text-[#1d1d1f]">
                                    <Store
                                        className="size-4 text-[#6e6e73]"
                                        aria-hidden="true"
                                    />
                                    {product.owner.name}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <MapPin
                                        className="size-4 text-[#6e6e73]"
                                        aria-hidden="true"
                                    />
                                    Ambil di{' '}
                                    {product.pickup_place?.name ??
                                        'titik pickup sekolah'}
                                </span>
                            </div>
                        </div>

                        <div className="border-y border-[#d2d2d7]/60 py-4">
                            {discountPercent !== null &&
                                product.original_price !== null && (
                                    <div className="mb-1 flex items-center gap-2">
                                        <span className="text-sm text-[#6e6e73] tabular-nums line-through">
                                            {formatRupiah(
                                                product.original_price,
                                            )}
                                        </span>
                                        <Badge variant="destructive">
                                            Hemat {discountPercent}%
                                        </Badge>
                                    </div>
                                )}

                            <p className="font-heading text-3xl font-semibold tracking-[-0.025em] text-[#1d1d1f] tabular-nums">
                                {formatRupiah(product.price)}
                            </p>

                            {(product.review_summary ||
                                (product.sold_count ?? 0) > 0) && (
                                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6e6e73]">
                                    {product.review_summary && (
                                        <span className="inline-flex items-center gap-1 font-semibold text-[#1d1d1f]">
                                            <Star
                                                className="size-4 fill-[#ff9500] text-[#ff9500]"
                                                aria-hidden="true"
                                            />
                                            <span className="tabular-nums">
                                                {product.review_summary.average}
                                            </span>
                                            <span className="font-normal text-[#6e6e73] tabular-nums">
                                                ({product.review_summary.count}{' '}
                                                ulasan)
                                            </span>
                                        </span>
                                    )}
                                    {product.sold_count !== null && (
                                        <span className="tabular-nums">
                                            {product.sold_count} terjual
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>

                        {/* Interactive Quantity + Purchase Actions */}
                        {isBuyer ? (
                            <div className="space-y-4">
                                {!notPurchasable && (
                                    <div className="flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-sm font-semibold text-[#1d1d1f]">
                                                Jumlah Pesanan
                                            </p>
                                            {minQuantity > 1 && (
                                                <p className="text-xs text-[#6e6e73]">
                                                    Minimal {minQuantity} item
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                disabled={
                                                    quantity <= minQuantity
                                                }
                                                onClick={() =>
                                                    setQuantity((q) =>
                                                        Math.max(
                                                            minQuantity,
                                                            q - 1,
                                                        ),
                                                    )
                                                }
                                                aria-label="Kurangi jumlah"
                                                className="border-[#d2d2d7] bg-white"
                                            >
                                                <Minus
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                            <span
                                                aria-live="polite"
                                                className="min-w-10 text-center text-base font-semibold text-[#1d1d1f] tabular-nums"
                                            >
                                                {quantity}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                disabled={
                                                    quantity >= maxQuantity
                                                }
                                                onClick={() =>
                                                    setQuantity((q) =>
                                                        Math.min(
                                                            maxQuantity,
                                                            q + 1,
                                                        ),
                                                    )
                                                }
                                                aria-label="Tambah jumlah"
                                                className="border-[#d2d2d7] bg-white"
                                            >
                                                <Plus
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </div>
                                    </div>
                                )}

                                <div className="hidden gap-2.5 lg:flex">
                                    {notPurchasable ? (
                                        <Button
                                            type="button"
                                            disabled
                                            className="flex-1 rounded-[980px]"
                                        >
                                            {isOutOfStock
                                                ? 'Stok habis'
                                                : 'Pre-order ditutup'}
                                        </Button>
                                    ) : (
                                        <>
                                            <Form
                                                {...storeCartItem.form(
                                                    product.slug,
                                                )}
                                                disableWhileProcessing
                                                className="flex-1"
                                            >
                                                {({ processing, errors }) => (
                                                    <div className="space-y-1.5">
                                                        <input
                                                            type="hidden"
                                                            name="quantity"
                                                            value={quantity}
                                                            readOnly
                                                        />
                                                        <Button
                                                            type="submit"
                                                            disabled={
                                                                processing
                                                            }
                                                            variant="outline"
                                                            className="w-full rounded-[980px] border-[#d2d2d7] bg-white hover:bg-[#e8e8ed]"
                                                        >
                                                            {processing ? (
                                                                <Spinner />
                                                            ) : (
                                                                <ShoppingCart
                                                                    className="size-4"
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                            Keranjang
                                                        </Button>
                                                        <InputError
                                                            message={
                                                                errors.quantity
                                                            }
                                                        />
                                                    </div>
                                                )}
                                            </Form>

                                            <Button
                                                asChild
                                                className="flex-1 rounded-[980px]"
                                            >
                                                <Link href={buyNowHref}>
                                                    Beli Sekarang
                                                </Link>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ) : auth.user ? (
                            <Button
                                type="button"
                                disabled
                                className="w-full rounded-[980px]"
                            >
                                <ShoppingCart
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Khusus Akun Pembeli
                            </Button>
                        ) : notPurchasable ? (
                            <Button
                                type="button"
                                disabled
                                className="w-full rounded-[980px]"
                            >
                                {isOutOfStock
                                    ? 'Stok habis'
                                    : 'Pre-order ditutup'}
                            </Button>
                        ) : (
                            <Button asChild className="w-full rounded-[980px]">
                                <Link href={login()}>
                                    Masuk untuk Membeli Produk Ini
                                </Link>
                            </Button>
                        )}
                    </div>
                </section>

                {/* Description & Product Details */}
                <section className="rounded-[12px] border-0 bg-[#f5f5f7] p-5 sm:p-7">
                    <h2 className="font-heading text-[21px] font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                        Tentang Produk
                    </h2>
                    <p className="mt-2.5 text-sm leading-7 whitespace-pre-line text-[#1d1d1f]/85 sm:text-base">
                        {product.description}
                    </p>
                    <dl className="mt-5 grid gap-3 border-t border-[#d2d2d7]/50 pt-5 text-sm sm:grid-cols-3">
                        <div className="rounded-[8px] bg-white p-4">
                            <dt className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                Jenis Pemenuhan
                            </dt>
                            <dd className="mt-1.5 flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                                <Clock3
                                    className="size-4 text-[#0071e3]"
                                    aria-hidden="true"
                                />
                                {product.fulfillment_type.label}
                            </dd>
                        </div>
                        <div className="rounded-[8px] bg-white p-4">
                            <dt className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                Penjual / Pengelola
                            </dt>
                            <dd className="mt-1.5 font-semibold text-[#1d1d1f]">
                                {product.owner.name}
                            </dd>
                        </div>
                        <div className="rounded-[8px] bg-white p-4">
                            <dt className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                Lokasi Pengambilan
                            </dt>
                            <dd className="mt-1.5 font-semibold text-[#1d1d1f]">
                                {product.pickup_place?.name ??
                                    'Titik Pickup Sekolah'}
                            </dd>
                        </div>
                    </dl>
                </section>

                {/* Reviews Section */}
                <section className="rounded-[12px] border-0 bg-[#f5f5f7] p-5 sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-heading text-[21px] font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                            Ulasan Pembeli
                        </h2>
                        {product.review_summary && (
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d1d1f]">
                                <Star
                                    className="size-4 fill-[#ff9500] text-[#ff9500]"
                                    aria-hidden="true"
                                />
                                <span className="tabular-nums">
                                    {product.review_summary.average.toFixed(1)}
                                </span>
                                <span className="font-normal text-[#6e6e73] tabular-nums">
                                    ({product.review_summary.count} ulasan)
                                </span>
                            </span>
                        )}
                    </div>

                    {isBuyer && product.can_review ? (
                        <div className="mt-4 rounded-[12px] border-0 bg-white p-4 sm:p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-heading text-sm font-semibold text-[#1d1d1f]">
                                    {product.my_review
                                        ? 'Ulasan Kamu'
                                        : 'Tulis Ulasan Kamu'}
                                </h3>
                                {product.my_review?.status.code ===
                                    'pending' && (
                                    <Badge variant="warning">
                                        Menunggu moderasi
                                    </Badge>
                                )}
                                {product.my_review?.status.code ===
                                    'rejected' && (
                                    <Badge variant="destructive">Ditolak</Badge>
                                )}
                            </div>

                            {product.my_review?.status.code === 'rejected' &&
                                product.my_review.rejection_reason && (
                                    <p className="mt-2 rounded-[8px] border-l-4 border-l-[#ff3b30] bg-[#ff3b30]/8 px-3 py-2 text-xs text-[#c92a22]">
                                        Alasan penolakan:{' '}
                                        {product.my_review.rejection_reason}
                                    </p>
                                )}

                            {product.my_review && (
                                <p className="mt-1 text-xs text-[#6e6e73]">
                                    Perubahan ulasan akan dimoderasi ulang
                                    sebelum tampil ke pembeli lain.
                                </p>
                            )}

                            <Form
                                {...(product.my_review
                                    ? updateReview.form(product.slug)
                                    : storeReview.form(product.slug))}
                                disableWhileProcessing
                                className="mt-3 space-y-3"
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <input
                                            type="hidden"
                                            name="rating"
                                            value={formRating}
                                            readOnly
                                        />
                                        <div
                                            className="flex items-center gap-1"
                                            role="radiogroup"
                                            aria-label="Pilih rating"
                                        >
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <button
                                                    key={star}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={
                                                        formRating === star
                                                    }
                                                    aria-label={`${star} bintang`}
                                                    onClick={() =>
                                                        setFormRating(star)
                                                    }
                                                    onMouseEnter={() =>
                                                        setHoveredRating(star)
                                                    }
                                                    onMouseLeave={() =>
                                                        setHoveredRating(0)
                                                    }
                                                    className="grid size-11 place-items-center rounded-[8px] transition-colors hover:bg-[#ff9500]/12 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                                                >
                                                    <Star
                                                        className={cn(
                                                            'size-6',
                                                            activeRating >= star
                                                                ? 'fill-[#ff9500] text-[#ff9500]'
                                                                : 'text-[#d2d2d7]',
                                                        )}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                        <InputError message={errors.rating} />

                                        <div>
                                            <label
                                                htmlFor="review-comment"
                                                className="sr-only"
                                            >
                                                Komentar ulasan
                                            </label>
                                            <Textarea
                                                id="review-comment"
                                                name="comment"
                                                placeholder={
                                                    product.my_review
                                                        ?.comment ??
                                                    'Bagikan pengalamanmu memakai produk ini (opsional)...'
                                                }
                                                defaultValue={
                                                    product.my_review
                                                        ?.comment ?? ''
                                                }
                                                maxLength={1000}
                                            />
                                        </div>
                                        <InputError message={errors.comment} />
                                        <InputError message={errors.review} />

                                        <Button
                                            type="submit"
                                            disabled={
                                                processing ||
                                                (!product.my_review &&
                                                    formRating === 0)
                                            }
                                            className="rounded-[980px]"
                                        >
                                            {processing && <Spinner />}
                                            {product.my_review
                                                ? 'Perbarui Ulasan'
                                                : 'Kirim Ulasan'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </div>
                    ) : isBuyer && !product.has_purchased ? (
                        <div className="mt-4 rounded-[8px] border-0 border-l-4 border-l-[#0071e3] bg-white px-4 py-3 text-sm font-medium text-[#1d1d1f]">
                            Selesaikan pesanan produk ini terlebih dahulu untuk
                            memberikan ulasan.
                        </div>
                    ) : !auth.user ? (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-white px-4 py-3">
                            <p className="text-sm text-[#6e6e73]">
                                Masuk terlebih dahulu untuk menulis ulasan.
                            </p>
                            <Button asChild variant="pill" size="sm">
                                <Link href={login()}>Masuk</Link>
                            </Button>
                        </div>
                    ) : null}

                    <div className="mt-6 space-y-4">
                        {product.reviews.length === 0 ? (
                            <p className="text-sm text-[#6e6e73]">
                                Belum ada ulasan untuk produk ini.
                            </p>
                        ) : (
                            product.reviews.map((review) => (
                                <article
                                    key={`${review.user_name}-${review.created_at}`}
                                    className="flex gap-3 border-b border-[#d2d2d7]/50 pb-4 last:border-b-0 last:pb-0"
                                >
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0071e3]/10 text-sm font-semibold text-[#0071e3]">
                                        {review.user_name.charAt(0)}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                            <p className="text-sm font-semibold text-[#1d1d1f]">
                                                {review.user_name}
                                            </p>
                                            <span className="flex items-center gap-0.5">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <Star
                                                        key={star}
                                                        className={cn(
                                                            'size-3.5',
                                                            review.rating >=
                                                                star
                                                                ? 'fill-[#ff9500] text-[#ff9500]'
                                                                : 'text-[#d2d2d7]',
                                                        )}
                                                        aria-hidden="true"
                                                    />
                                                ))}
                                            </span>
                                            <span className="text-xs text-[#6e6e73]">
                                                {formatDate(review.created_at)}
                                            </span>
                                        </div>
                                        {review.comment && (
                                            <p className="mt-1.5 text-sm leading-6 text-[#1d1d1f]/80">
                                                {review.comment}
                                            </p>
                                        )}
                                    </div>
                                </article>
                            ))
                        )}
                    </div>
                </section>
            </div>

            {/* Unobstructed Mobile Sticky Purchase Bar (BottomNav auto-hidden on /catalog/*) */}
            {isBuyer && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#d2d2d7]/60 bg-white/85 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[20px] lg:hidden">
                    <div className="mx-auto flex max-w-lg items-center gap-2.5">
                        {notPurchasable ? (
                            <Button
                                type="button"
                                disabled
                                className="flex-1 rounded-[980px]"
                            >
                                {isOutOfStock
                                    ? 'Stok habis'
                                    : 'Pre-order ditutup'}
                            </Button>
                        ) : (
                            <>
                                <Form
                                    {...storeCartItem.form(product.slug)}
                                    disableWhileProcessing
                                    className="flex-1"
                                >
                                    {({ processing }) => (
                                        <>
                                            <input
                                                type="hidden"
                                                name="quantity"
                                                value={quantity}
                                                readOnly
                                            />
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                                variant="outline"
                                                className="w-full rounded-[980px] border-[#d2d2d7] bg-white"
                                            >
                                                {processing ? (
                                                    <Spinner />
                                                ) : (
                                                    <ShoppingCart
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                Keranjang
                                            </Button>
                                        </>
                                    )}
                                </Form>

                                <Button
                                    asChild
                                    className="flex-1 rounded-[980px]"
                                >
                                    <Link href={buyNowHref}>Beli Sekarang</Link>
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
