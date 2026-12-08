import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronRight,
    GraduationCap,
    Heart,
    Minus,
    Package,
    Plus,
    ShoppingBag,
    Star,
    Store,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { BuyerPage } from '@/components/buyer/buyer-page';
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

type ProductVariantOption = {
    id: number;
    name: string;
    sku: string | null;
    price: number;
    stock: number;
};

type CatalogProduct = {
    id: number;
    name: string;
    slug: string;
    description: string;
    price: number;
    original_price: number | null;
    stock: number;
    variant_label: string | null;
    variants: ProductVariantOption[];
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
    rating_distribution?: Array<{ star: number; count: number }>;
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

    const hasVariants = product.variants.length > 0;
    const [variantId, setVariantId] = useState<number | null>(
        () =>
            (
                product.variants.find(
                    (variant) => product.is_pre_order || variant.stock > 0,
                ) ?? null
            )?.id ?? null,
    );
    const selectedVariant =
        product.variants.find((variant) => variant.id === variantId) ?? null;
    // A chosen variant drives the shown price and stock; with nothing to
    // choose (all variants sold out) the product reads as out of stock.
    const price = selectedVariant?.price ?? product.price;
    const stock = hasVariants ? (selectedVariant?.stock ?? 0) : product.stock;
    const isOutOfStock = !product.is_pre_order && stock <= 0;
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
    const maxQuantity = product.is_pre_order ? 1000 : Math.max(1, stock);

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
        product.original_price !== null && product.original_price > price
            ? Math.round(
                  ((product.original_price - price) / product.original_price) *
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
            ...(selectedVariant ? { variant: selectedVariant.id } : {}),
        },
    });

    const chooseVariant = (variant: ProductVariantOption) => {
        setVariantId(variant.id);

        if (!product.is_pre_order) {
            setQuantity((current) =>
                Math.min(current, Math.max(1, variant.stock)),
            );
        }
    };

    const OutletIcon =
        product.owner.type === 'up_jurusan' ? GraduationCap : Store;
    const pickupName = product.pickup_place?.name ?? product.owner.name;
    const distribution = product.rating_distribution ?? [];
    const ratingTotal = distribution.reduce((sum, row) => sum + row.count, 0);

    const stepper = (
        <div className="flex shrink-0 items-center gap-1 rounded-full bg-canvas p-[5px]">
            <button
                type="button"
                disabled={quantity <= minQuantity}
                onClick={() => setQuantity((q) => Math.max(minQuantity, q - 1))}
                aria-label="Kurangi jumlah"
                className="flex size-[38px] items-center justify-center rounded-full bg-white text-ink transition-opacity disabled:opacity-40"
            >
                <Minus className="size-4" aria-hidden="true" />
            </button>
            <span
                aria-live="polite"
                className="w-9 text-center text-base font-extrabold text-ink tabular-nums"
            >
                {quantity}
            </span>
            <button
                type="button"
                disabled={quantity >= maxQuantity}
                onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                aria-label="Tambah jumlah"
                className="flex size-[38px] items-center justify-center rounded-full bg-white text-ink transition-opacity disabled:opacity-40"
            >
                <Plus className="size-4" aria-hidden="true" />
            </button>
        </div>
    );

    const addToCartForm = (className?: string) => (
        <Form
            {...storeCartItem.form(product.slug)}
            disableWhileProcessing
            className={cn('min-w-0 flex-1', className)}
        >
            {({ processing, errors }) => (
                <div className="flex flex-col gap-1.5">
                    <input
                        type="hidden"
                        name="quantity"
                        value={quantity}
                        readOnly
                    />
                    {selectedVariant && (
                        <input
                            type="hidden"
                            name="variant_id"
                            value={selectedVariant.id}
                            readOnly
                        />
                    )}
                    <Button
                        type="submit"
                        disabled={processing}
                        className="h-[50px] w-full"
                    >
                        {processing ? (
                            <Spinner />
                        ) : (
                            <ShoppingBag
                                className="size-4"
                                aria-hidden="true"
                            />
                        )}
                        <span className="truncate">
                            <span className="max-sm:hidden">
                                Tambah ke keranjang
                            </span>
                            <span className="sm:hidden">Tambah</span> ·{' '}
                            {formatRupiah(price * quantity)}
                        </span>
                    </Button>
                    <InputError message={errors.quantity} />
                    <InputError message={errors.variant_id} />
                </div>
            )}
        </Form>
    );

    return (
        <>
            <Head title={product.name} />

            <BuyerPage className="pb-40 lg:pb-10">
                <nav
                    aria-label="Breadcrumb"
                    className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-subtle"
                >
                    <Link
                        href={home()}
                        className="inline-flex items-center gap-1.5 rounded-full hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <ArrowLeft className="size-3.5" aria-hidden="true" />
                        Beranda
                    </Link>
                    <span aria-hidden="true">/</span>
                    <Link
                        href={home({
                            query: { category: product.category.slug },
                        })}
                        className="truncate rounded-full hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        {product.category.name}
                    </Link>
                    <span aria-hidden="true">/</span>
                    <span className="truncate text-ink" aria-current="page">
                        {product.name}
                    </span>
                </nav>

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <section className="flex flex-col gap-[18px] lg:flex-row lg:items-start">
                    {/* Gallery */}
                    <div className="relative overflow-hidden rounded-[28px] bg-white p-2 sm:rounded-[32px] sm:p-3 lg:sticky lg:top-28 lg:w-[560px] lg:shrink-0">
                        <div className="aspect-square overflow-hidden rounded-[22px] bg-canvas sm:rounded-[24px] lg:aspect-[536/600]">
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
                                <div className="flex size-full items-center justify-center text-subtle">
                                    <Package
                                        className="size-16"
                                        aria-hidden="true"
                                    />
                                </div>
                            )}
                        </div>
                        {(product.sold_count ?? 0) > 0 && (
                            <span className="absolute top-5 left-5 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-ink sm:top-6 sm:left-6">
                                {product.sold_count} terjual
                            </span>
                        )}
                        {isBuyer && (
                            <button
                                type="button"
                                disabled={wishlistLoading}
                                onClick={handleWishlistToggle}
                                aria-label={
                                    wishlisted
                                        ? 'Hapus dari wishlist'
                                        : 'Simpan ke wishlist'
                                }
                                aria-pressed={wishlisted}
                                className={cn(
                                    'absolute top-5 right-5 flex size-10 items-center justify-center rounded-full bg-white transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60 sm:top-6 sm:right-6',
                                    wishlisted
                                        ? 'text-danger'
                                        : 'text-ink hover:text-danger',
                                )}
                            >
                                <Heart
                                    className={cn(
                                        'size-[18px]',
                                        wishlisted && 'fill-danger',
                                    )}
                                    aria-hidden="true"
                                />
                            </button>
                        )}
                    </div>

                    {/* Info column */}
                    <div className="flex min-w-0 flex-1 flex-col gap-[18px]">
                        <div className="flex flex-col gap-[18px] rounded-[28px] bg-white p-5 sm:rounded-[32px] sm:p-[26px]">
                            <span className="inline-flex items-center gap-2 self-start rounded-full bg-canvas py-[5px] pr-3 pl-[5px]">
                                <span className="flex size-[26px] items-center justify-center rounded-full bg-brand-soft">
                                    <OutletIcon
                                        className="size-3 text-ink"
                                        aria-hidden="true"
                                    />
                                </span>
                                <span className="text-xs font-bold text-ink">
                                    {product.owner.name} ·{' '}
                                    {product.category.name}
                                </span>
                            </span>

                            <div className="flex flex-col gap-2">
                                <h1 className="text-2xl leading-tight font-extrabold text-ink sm:text-[32px]">
                                    {product.name}
                                </h1>
                                {(product.review_summary ||
                                    (product.sold_count ?? 0) > 0) && (
                                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-subtle">
                                        {product.review_summary && (
                                            <>
                                                <Star
                                                    className="size-3.5 fill-[#D97706] text-[#D97706]"
                                                    aria-hidden="true"
                                                />
                                                <span className="font-extrabold text-ink tabular-nums">
                                                    {product.review_summary.average.toFixed(
                                                        1,
                                                    )}
                                                </span>
                                                <span className="tabular-nums">
                                                    ·{' '}
                                                    {
                                                        product.review_summary
                                                            .count
                                                    }{' '}
                                                    ulasan
                                                </span>
                                            </>
                                        )}
                                        {(product.sold_count ?? 0) > 0 && (
                                            <span className="tabular-nums">
                                                · {product.sold_count} terjual
                                            </span>
                                        )}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <p className="text-[26px] font-extrabold text-ink tabular-nums sm:text-[30px]">
                                    {formatRupiah(price)}
                                </p>
                                {discountPercent !== null &&
                                    product.original_price !== null && (
                                        <span className="text-sm font-semibold text-subtle tabular-nums line-through">
                                            {formatRupiah(
                                                product.original_price,
                                            )}
                                        </span>
                                    )}
                                {discountPercent !== null && (
                                    <Badge variant="destructive">
                                        Hemat {discountPercent}%
                                    </Badge>
                                )}
                                {product.is_pre_order ? (
                                    <span
                                        className={cn(
                                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-[5px] text-[11px] font-bold',
                                            isPreOrderClosed
                                                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                                : 'bg-brand-soft text-brand-strong',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'size-1.5 rounded-full',
                                                isPreOrderClosed
                                                    ? 'bg-[#B91C1C]'
                                                    : 'bg-brand',
                                            )}
                                        />
                                        {isPreOrderClosed
                                            ? 'Pre-order ditutup'
                                            : `Pre-order · siap ${product.pre_order_estimate_days} hari`}
                                    </span>
                                ) : (
                                    <span
                                        className={cn(
                                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-[5px] text-[11px] font-bold',
                                            isOutOfStock
                                                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                                : 'bg-brand-soft text-brand-strong',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'size-1.5 rounded-full',
                                                isOutOfStock
                                                    ? 'bg-[#B91C1C]'
                                                    : 'bg-brand',
                                            )}
                                        />
                                        {isOutOfStock
                                            ? 'Stok habis'
                                            : `Tersedia · sisa ${stock}`}
                                    </span>
                                )}
                            </div>

                            <p className="text-sm leading-relaxed font-medium whitespace-pre-line text-subtle">
                                {product.description}
                            </p>

                            {hasVariants && (
                                <VariantPicker
                                    label={product.variant_label}
                                    variants={product.variants}
                                    selectedId={variantId}
                                    trackStock={!product.is_pre_order}
                                    onSelect={chooseVariant}
                                />
                            )}

                            {product.is_pre_order &&
                                preOrderStatus !== null &&
                                preOrderMeta && (
                                    <div
                                        className={cn(
                                            'rounded-[16px] px-4 py-3 text-[13px]',
                                            isPreOrderClosed
                                                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                                : 'bg-[#FEF3C7] text-[#92400E]',
                                        )}
                                    >
                                        <p className="font-bold">
                                            {isPreOrderClosed
                                                ? 'Pre-order untuk produk ini sudah ditutup.'
                                                : `Produk pre-order. Estimasi siap ${product.pre_order_estimate_days} hari setelah pesanan dibuat.`}
                                        </p>
                                        {product.pre_order_note && (
                                            <p className="mt-1 font-medium">
                                                {product.pre_order_note}
                                            </p>
                                        )}
                                        {(deadlineSummary ||
                                            product.pre_order_min_quantity) && (
                                            <p className="mt-1 font-medium">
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

                            {isBuyer ? (
                                notPurchasable ? (
                                    <Button
                                        type="button"
                                        disabled
                                        className="h-[50px] w-full"
                                    >
                                        {isOutOfStock
                                            ? 'Stok habis'
                                            : 'Pre-order ditutup'}
                                    </Button>
                                ) : (
                                    <>
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="h-[50px] w-full lg:hidden"
                                        >
                                            <Link href={buyNowHref}>
                                                Beli sekarang
                                            </Link>
                                        </Button>
                                        <div className="hidden flex-col gap-3 lg:flex">
                                            {minQuantity > 1 && (
                                                <p className="text-xs font-semibold text-subtle">
                                                    Minimal pemesanan{' '}
                                                    {minQuantity} item
                                                </p>
                                            )}
                                            <div className="flex items-start gap-3">
                                                {stepper}
                                                {addToCartForm()}
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    className="h-[50px] shrink-0 px-5"
                                                >
                                                    <Link href={buyNowHref}>
                                                        Beli sekarang
                                                    </Link>
                                                </Button>
                                            </div>
                                        </div>
                                    </>
                                )
                            ) : auth.user ? (
                                <Button
                                    type="button"
                                    disabled
                                    className="h-[50px] w-full"
                                >
                                    Khusus akun pembeli
                                </Button>
                            ) : notPurchasable ? (
                                <Button
                                    type="button"
                                    disabled
                                    className="h-[50px] w-full"
                                >
                                    {isOutOfStock
                                        ? 'Stok habis'
                                        : 'Pre-order ditutup'}
                                </Button>
                            ) : (
                                <Button asChild className="h-[50px] w-full">
                                    <Link href={login()}>
                                        Masuk untuk membeli
                                    </Link>
                                </Button>
                            )}
                        </div>

                        <HowYouGetItCard pickupName={pickupName} />
                    </div>
                </section>

                {/* Ratings & reviews */}
                <section
                    aria-labelledby="ratings-title"
                    className="flex flex-col gap-6 rounded-[28px] bg-white p-5 sm:rounded-[32px] sm:p-[26px] lg:flex-row lg:gap-10"
                >
                    <div className="flex flex-col gap-5 lg:w-[340px] lg:shrink-0">
                        <h2
                            id="ratings-title"
                            className="text-lg font-extrabold text-ink"
                        >
                            Rating & ulasan
                        </h2>
                        <div className="flex items-center gap-3.5">
                            <p className="text-[52px] leading-none font-extrabold text-ink tabular-nums">
                                {product.review_summary
                                    ? product.review_summary.average.toFixed(1)
                                    : '–'}
                            </p>
                            <div className="flex flex-col gap-1">
                                <StarRow
                                    rating={
                                        product.review_summary?.average ?? 0
                                    }
                                    size="md"
                                />
                                <p className="text-xs font-medium text-subtle tabular-nums">
                                    {product.review_summary?.count ?? 0} ulasan
                                </p>
                            </div>
                        </div>
                        {distribution.length > 0 && (
                            <ul
                                className="flex flex-col gap-2"
                                aria-label="Sebaran rating"
                            >
                                {distribution.map((row) => (
                                    <li
                                        key={row.star}
                                        className="flex items-center gap-2.5"
                                    >
                                        <span className="flex w-7 items-center gap-[3px] text-xs font-bold text-ink">
                                            {row.star}
                                            <Star
                                                className="size-[11px] fill-[#F59E0B] text-[#F59E0B]"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <span className="h-2 flex-1 overflow-hidden rounded-[4px] bg-canvas">
                                            <span
                                                className="block h-full rounded-[4px] bg-[#F59E0B]"
                                                style={{
                                                    width:
                                                        ratingTotal > 0
                                                            ? `${(row.count / ratingTotal) * 100}%`
                                                            : '0%',
                                                }}
                                            />
                                        </span>
                                        <span className="w-[30px] text-right text-xs font-semibold text-subtle tabular-nums">
                                            {row.count}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-4">
                        {isBuyer && product.can_review ? (
                            <div className="rounded-[22px] bg-canvas p-4 sm:p-5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-sm font-extrabold text-ink">
                                        {product.my_review
                                            ? 'Ulasan kamu'
                                            : 'Tulis ulasan kamu'}
                                    </h3>
                                    {product.my_review?.status.code ===
                                        'pending' && (
                                        <Badge variant="warning">
                                            Menunggu moderasi
                                        </Badge>
                                    )}
                                    {product.my_review?.status.code ===
                                        'rejected' && (
                                        <Badge variant="destructive">
                                            Ditolak
                                        </Badge>
                                    )}
                                </div>

                                {product.my_review?.status.code ===
                                    'rejected' &&
                                    product.my_review.rejection_reason && (
                                        <p className="mt-2 rounded-[12px] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                                            Alasan penolakan:{' '}
                                            {product.my_review.rejection_reason}
                                        </p>
                                    )}

                                {product.my_review && (
                                    <p className="mt-1 text-xs font-medium text-subtle">
                                        Perubahan ulasan akan dimoderasi ulang
                                        sebelum tampil ke pembeli lain.
                                    </p>
                                )}

                                <Form
                                    {...(product.my_review
                                        ? updateReview.form(product.slug)
                                        : storeReview.form(product.slug))}
                                    disableWhileProcessing
                                    className="mt-3 flex flex-col gap-3"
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
                                                            setHoveredRating(
                                                                star,
                                                            )
                                                        }
                                                        onMouseLeave={() =>
                                                            setHoveredRating(0)
                                                        }
                                                        className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                                    >
                                                        <Star
                                                            className={cn(
                                                                'size-6',
                                                                activeRating >=
                                                                    star
                                                                    ? 'fill-[#F59E0B] text-[#F59E0B]'
                                                                    : 'fill-line text-line',
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                ))}
                                            </div>
                                            <InputError
                                                message={errors.rating}
                                            />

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
                                                        'Bagikan pengalamanmu dengan produk ini (opsional)…'
                                                    }
                                                    defaultValue={
                                                        product.my_review
                                                            ?.comment ?? ''
                                                    }
                                                    maxLength={1000}
                                                    className="bg-white"
                                                />
                                            </div>
                                            <InputError
                                                message={errors.comment}
                                            />
                                            <InputError
                                                message={errors.review}
                                            />

                                            <Button
                                                type="submit"
                                                disabled={
                                                    processing ||
                                                    (!product.my_review &&
                                                        formRating === 0)
                                                }
                                                className="self-start"
                                            >
                                                {processing && <Spinner />}
                                                {product.my_review
                                                    ? 'Perbarui ulasan'
                                                    : 'Kirim ulasan'}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </div>
                        ) : isBuyer && !product.has_purchased ? (
                            <p className="rounded-[16px] bg-canvas px-4 py-3 text-[13px] font-medium text-subtle">
                                Hanya pembeli yang sudah menerima pesanan produk
                                ini yang bisa memberi ulasan.
                            </p>
                        ) : !auth.user ? (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-canvas px-4 py-3">
                                <p className="text-[13px] font-medium text-subtle">
                                    Masuk terlebih dahulu untuk menulis ulasan.
                                </p>
                                <Button asChild variant="outline" size="sm">
                                    <Link href={login()}>Masuk</Link>
                                </Button>
                            </div>
                        ) : null}

                        {product.reviews.length === 0 ? (
                            <p className="text-sm font-medium text-subtle">
                                Belum ada ulasan untuk produk ini.
                            </p>
                        ) : (
                            <ul className="flex flex-col">
                                {product.reviews.map((review) => (
                                    <li
                                        key={`${review.user_name}-${review.created_at}`}
                                        className="flex gap-3 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0"
                                    >
                                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FDE68A] text-xs font-extrabold text-[#92400E]">
                                            {initials(review.user_name)}
                                        </span>
                                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                <p className="text-sm font-bold text-ink">
                                                    {review.user_name}
                                                </p>
                                                <span className="text-xs font-medium text-subtle">
                                                    ·{' '}
                                                    {formatDate(
                                                        review.created_at,
                                                    )}
                                                </span>
                                                <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#334155]">
                                                    Sudah membeli
                                                </span>
                                            </div>
                                            <StarRow rating={review.rating} />
                                            {review.comment && (
                                                <p className="text-sm leading-relaxed font-medium text-ink">
                                                    {review.comment}
                                                </p>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </section>
            </BuyerPage>

            {/* Mobile sticky action bar (bottom tab bar is hidden on /catalog/*) */}
            {isBuyer && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] lg:hidden">
                    <div className="mx-auto flex max-w-lg items-start gap-2.5">
                        {notPurchasable ? (
                            <Button
                                type="button"
                                disabled
                                className="h-[50px] flex-1"
                            >
                                {isOutOfStock
                                    ? 'Stok habis'
                                    : 'Pre-order ditutup'}
                            </Button>
                        ) : (
                            <>
                                {stepper}
                                {addToCartForm()}
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

function initials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
}

function StarRow({
    rating,
    size = 'sm',
}: {
    rating: number;
    size?: 'sm' | 'md';
}) {
    return (
        <span
            className="flex items-center gap-[3px]"
            aria-label={`${rating.toFixed(1)} dari 5 bintang`}
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    className={cn(
                        size === 'md' ? 'size-4' : 'size-3.5',
                        Math.round(rating) >= star
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'fill-line text-line',
                    )}
                    aria-hidden="true"
                />
            ))}
        </span>
    );
}

function HowYouGetItCard({ pickupName }: { pickupName: string }) {
    const steps = ['Disiapkan', 'Siap diambil', 'Selesai'];

    return (
        <section
            aria-label="Cara mendapatkan pesanan"
            className="flex flex-col gap-4 rounded-[28px] bg-ink p-5 sm:rounded-[32px] sm:p-6 md:flex-row md:items-center md:gap-5"
        >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="text-[11px] font-bold tracking-[1px] text-[#A5B4FC] uppercase">
                    Cara mendapatkannya
                </p>
                <p className="text-[17px] font-extrabold text-white">
                    Ambil di counter {pickupName}
                </p>
                <p className="text-xs font-medium text-[#94A3B8]">
                    Petugas piket menyiapkan pesananmu dan mengabari saat siap
                    diambil.
                </p>
            </div>
            <ol className="flex flex-wrap items-center gap-1.5">
                {steps.map((step, index) => (
                    <li key={step} className="flex items-center gap-1.5">
                        {index > 0 && (
                            <ChevronRight
                                className="size-3.5 text-subtle"
                                aria-hidden="true"
                            />
                        )}
                        <span className="rounded-full bg-white/10 px-3 py-[7px] text-xs font-bold text-white">
                            {step}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

function VariantPicker({
    label,
    variants,
    selectedId,
    trackStock,
    onSelect,
}: {
    label: string | null;
    variants: ProductVariantOption[];
    selectedId: number | null;
    trackStock: boolean;
    onSelect: (variant: ProductVariantOption) => void;
}) {
    const heading = label ?? 'Varian';

    return (
        <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                {heading}
            </legend>
            <div
                role="radiogroup"
                aria-label={heading}
                className="flex flex-wrap gap-2"
            >
                {variants.map((variant) => {
                    const active = variant.id === selectedId;
                    const soldOut = trackStock && variant.stock <= 0;

                    return (
                        <button
                            key={variant.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={soldOut}
                            onClick={() => onSelect(variant)}
                            title={soldOut ? 'Stok habis' : undefined}
                            className={cn(
                                'rounded-full px-4 py-[9px] text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                active
                                    ? 'bg-brand-soft font-bold text-brand-strong ring-[1.5px] ring-brand'
                                    : 'bg-canvas font-semibold text-ink hover:bg-line/70',
                                soldOut &&
                                    'cursor-not-allowed text-subtle line-through opacity-60 hover:bg-canvas',
                            )}
                        >
                            {variant.name}
                        </button>
                    );
                })}
            </div>
        </fieldset>
    );
}
