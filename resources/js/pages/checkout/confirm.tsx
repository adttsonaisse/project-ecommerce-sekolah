import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CreditCard,
    MapPin,
    Package,
    ShoppingBag,
    ShoppingCart,
    Store,
    Truck,
    User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { BuyerNote } from '@/components/product/buyer-note';
import { VariantTag } from '@/components/product/variant-tag';
import { Alert } from '@/components/ui/alert';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    ModalHead,
    ModalNotice,
    ModalSummary,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { WorkspaceEmptyState } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import type { PreOrderStatus } from '@/lib/pre-order';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { checkout, home } from '@/routes';
import { index as cartIndex } from '@/routes/cart';
import type { Auth } from '@/types';

type CheckoutItem = {
    id: number;
    source: 'cart' | 'buy_now';
    quantity: number;
    subtotal: number;
    is_valid?: boolean;
    invalid_reasons?: string[];
    variant: { id: number; name: string; label: string | null } | null;
    needs_variant: boolean;
    note?: string | null;
    product: {
        id: number;
        name: string;
        slug: string;
        price: number;
        stock: number;
        is_pre_order: boolean;
        pre_order_estimate_days: number | null;
        pre_order_deadline: string | null;
        pre_order_status?: PreOrderStatus | null;
        pre_order_min_quantity: number | null;
        pre_order_note: string | null;
        image: string | null;
        seller: {
            id: number;
            name: string;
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
    };
};

type DeliveryFeeTier = {
    min_spend: number;
    fee: number;
};

type DeliveryZone = {
    id: string;
    name: string;
    covers: string | null;
    fee: number;
    eta: string | null;
    breaks_only: boolean;
    tiered: boolean;
};

type Props = {
    items: CheckoutItem[];
    summary: {
        total_items: number;
        total_price: number;
        delivery_fee_tiers: DeliveryFeeTier[];
        delivery_zones: DeliveryZone[];
    };
};

type PageProps = {
    auth: Auth;
} & SharedPageProps;

const CHECKOUT_FORM_ID = 'checkout-confirm-form';

export default function CheckoutConfirm({ items, summary }: Props) {
    const { auth } = usePage<PageProps>().props;
    const [pickupMethod, setPickupMethod] = useState<'pickup' | 'delivery'>(
        'pickup',
    );
    const [pickupLocation, setPickupLocation] = useState('');
    const matchedTier =
        pickupMethod === 'delivery'
            ? ([...summary.delivery_fee_tiers]
                  .sort((a, b) => a.min_spend - b.min_spend)
                  .filter((tier) => summary.total_price >= tier.min_spend)
                  .at(-1) ?? null)
            : null;
    const zones = summary.delivery_zones;
    const [zoneId, setZoneId] = useState(zones.length === 1 ? zones[0].id : '');
    const zone =
        pickupMethod === 'delivery'
            ? (zones.find((option) => option.id === zoneId) ?? null)
            : null;
    // Mirrors DeliveryZones::fee(): spending more only makes a zone cheaper.
    const zoneFee = (option: DeliveryZone) =>
        option.tiered && matchedTier && matchedTier.min_spend > 0
            ? Math.min(option.fee, matchedTier.fee)
            : option.fee;
    const deliveryFee =
        zones.length > 0 ? (zone ? zoneFee(zone) : 0) : (matchedTier?.fee ?? 0);
    const feeLabel =
        deliveryFee > 0
            ? formatRupiah(deliveryFee)
            : zones.length > 0 && !zone
              ? 'Pilih zona'
              : 'Gratis';
    const grandTotal = summary.total_price + deliveryFee;
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
    const [pendingLeaveUrl, setPendingLeaveUrl] = useState<string | null>(null);
    const allowNavigationRef = useRef(false);
    const checkoutSubmittingRef = useRef(false);
    const buyer = auth.user;
    const hasInvalidStock = items.some(
        (item) =>
            !item.product.is_pre_order &&
            (item.product.stock <= 0 || item.quantity > item.product.stock),
    );
    const invalidPreOrderItems = items.filter(
        (item) => item.is_valid === false && item.invalid_reasons?.length,
    );
    const hasInvalidPreOrder = invalidPreOrderItems.length > 0;
    const hasBlockingIssue = hasInvalidStock || hasInvalidPreOrder;
    const hasPendingCheckout = items.length > 0;
    const buyNowItem = items.find((item) => item.source === 'buy_now') ?? null;

    useEffect(() => {
        if (!hasPendingCheckout) {
            return;
        }

        const warnBeforeLeave = (event: BeforeUnloadEvent) => {
            if (checkoutSubmittingRef.current) {
                return;
            }

            event.preventDefault();
            event.returnValue = '';
        };

        window.addEventListener('beforeunload', warnBeforeLeave);

        return () =>
            window.removeEventListener('beforeunload', warnBeforeLeave);
    }, [hasPendingCheckout]);

    useEffect(() => {
        if (!hasPendingCheckout) {
            return;
        }

        return router.on('before', (event) => {
            if (allowNavigationRef.current || checkoutSubmittingRef.current) {
                return;
            }

            if (
                event.detail.visit.method !== 'get' ||
                event.detail.visit.prefetch
            ) {
                return;
            }

            event.preventDefault();
            setPendingLeaveUrl(event.detail.visit.url.href);
            setLeaveDialogOpen(true);
        });
    }, [hasPendingCheckout]);

    useEffect(() => {
        return router.on('finish', () => {
            checkoutSubmittingRef.current = false;
        });
    }, []);

    const continuePendingNavigation = () => {
        if (!pendingLeaveUrl) {
            setLeaveDialogOpen(false);

            return;
        }

        allowNavigationRef.current = true;
        setLeaveDialogOpen(false);
        router.visit(pendingLeaveUrl);
        window.setTimeout(() => {
            allowNavigationRef.current = false;
        }, 0);
    };

    const outlets = Object.values(
        items.reduce<
            Record<
                string,
                { name: string; place: string; items: CheckoutItem[] }
            >
        >((groups, item) => {
            const name = item.product.seller.name;
            groups[name] ??= {
                name,
                place: item.product.pickup_place?.name ?? name,
                items: [],
            };
            groups[name].items.push(item);

            return groups;
        }, {}),
    );

    const checkoutForm = () =>
        document.getElementById(CHECKOUT_FORM_ID) as HTMLFormElement | null;

    const reviewOrder = () => {
        if (checkoutForm()?.reportValidity()) {
            setConfirmOpen(true);
        }
    };

    const placeOrder = () => {
        setConfirmOpen(false);
        checkoutForm()?.requestSubmit();
    };

    return (
        <>
            <Head title="Konfirmasi Pembayaran" />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 pb-32 sm:px-6 lg:px-8 lg:pb-10">
                <header className="flex flex-col gap-4 border-b border-line/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="font-heading text-2xl font-extrabold text-ink sm:text-3xl">
                            Konfirmasi Pesanan
                        </h1>
                        <p className="text-sm text-subtle">
                            Periksa kembali daftar item dan pilih cara
                            pengambilan sebelum membuat pesanan.
                        </p>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="w-fit rounded-full border-line"
                    >
                        <Link href={cartIndex()}>
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            Kembali ke Keranjang
                        </Link>
                    </Button>
                </header>

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
                    {/* Buyer & Order Items */}
                    <div className="space-y-5">
                        <section className="rounded-[24px] border-0 bg-white p-5 sm:p-6">
                            <h2 className="flex items-center gap-2 font-heading text-[17px] font-extrabold text-ink">
                                <User
                                    className="size-4.5 text-brand"
                                    aria-hidden="true"
                                />
                                Data Pemesan
                            </h2>
                            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                                <div className="rounded-[16px] bg-canvas p-3.5">
                                    <dt className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                        Nama
                                    </dt>
                                    <dd className="mt-1 font-semibold text-ink">
                                        {buyer?.name ?? '-'}
                                    </dd>
                                </div>
                                <div className="rounded-[16px] bg-canvas p-3.5">
                                    <dt className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                        Email
                                    </dt>
                                    <dd className="mt-1 font-semibold break-all text-ink">
                                        {buyer?.email ?? '-'}
                                    </dd>
                                </div>
                            </dl>
                        </section>

                        {items.length === 0 ? (
                            <WorkspaceEmptyState
                                icon={ShoppingCart}
                                title="Belum ada item untuk di-checkout"
                                description="Tambahkan produk ke keranjang atau gunakan Beli Sekarang dari halaman produk."
                                action={{
                                    label: 'Jelajahi Katalog',
                                    href: home(),
                                }}
                            />
                        ) : (
                            <section className="space-y-3">
                                <h2 className="font-heading text-[17px] font-extrabold text-ink">
                                    Daftar Produk ({items.length})
                                </h2>
                                {items.map((item) => {
                                    const src = productImageUrl(
                                        item.product.image,
                                    );
                                    const stockIssue =
                                        !item.product.is_pre_order &&
                                        (item.product.stock <= 0 ||
                                            item.quantity > item.product.stock);

                                    return (
                                        <div
                                            key={item.id}
                                            className="flex gap-3.5 rounded-[24px] border-0 bg-white p-4"
                                        >
                                            <div className="aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-[16px] bg-canvas">
                                                {src ? (
                                                    <img
                                                        src={src}
                                                        alt={item.product.name}
                                                        width={64}
                                                        height={85}
                                                        loading="lazy"
                                                        className="size-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex size-full items-center justify-center bg-canvas text-subtle">
                                                        <Package
                                                            className="size-6"
                                                            aria-hidden="true"
                                                        />
                                                    </div>
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1 space-y-1">
                                                <p className="line-clamp-2 font-heading text-sm font-extrabold text-ink sm:text-base">
                                                    {item.product.name}
                                                </p>
                                                <BuyerNote note={item.note} />
                                                {item.variant && (
                                                    <VariantTag
                                                        name={item.variant.name}
                                                        label={
                                                            item.variant.label
                                                        }
                                                    />
                                                )}
                                                <p className="flex items-center gap-1.5 text-xs text-subtle">
                                                    <Store
                                                        className="size-3.5 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    <span>
                                                        {
                                                            item.product.seller
                                                                .name
                                                        }
                                                    </span>
                                                </p>
                                                <p className="flex items-center gap-1.5 text-xs text-subtle">
                                                    <MapPin
                                                        className="size-3.5 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                    <span>
                                                        Ambil di{' '}
                                                        {item.product
                                                            .pickup_place
                                                            ?.name ??
                                                            'titik pickup sekolah'}
                                                    </span>
                                                </p>
                                                <div className="flex items-center justify-between gap-3 pt-2">
                                                    <span
                                                        className={cn(
                                                            'text-xs font-medium',
                                                            stockIssue ||
                                                                item.is_valid ===
                                                                    false
                                                                ? 'text-[#B91C1C]'
                                                                : 'text-subtle',
                                                        )}
                                                    >
                                                        {item.quantity} item
                                                        {item.product
                                                            .is_pre_order &&
                                                            item.product
                                                                .pre_order_status !==
                                                                'closed' &&
                                                            ` · PO ${item.product.pre_order_estimate_days} hari`}
                                                        {item.product
                                                            .is_pre_order &&
                                                            item.product
                                                                .pre_order_status ===
                                                                'closed' &&
                                                            ' · Pre-order ditutup'}
                                                    </span>
                                                    <span className="font-heading font-extrabold text-ink tabular-nums">
                                                        {formatRupiah(
                                                            item.subtotal,
                                                        )}
                                                    </span>
                                                </div>

                                                {item.is_valid === false &&
                                                    !!item.invalid_reasons
                                                        ?.length && (
                                                        <Alert
                                                            variant="compact"
                                                            tone="danger"
                                                            className="mt-2"
                                                        >
                                                            {
                                                                item
                                                                    .invalid_reasons[0]
                                                            }
                                                        </Alert>
                                                    )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </section>
                        )}
                    </div>

                    {/* Payment & Pickup Form */}
                    <section className="h-fit rounded-[24px] border-0 bg-white p-5 sm:p-6 lg:sticky lg:top-24">
                        <h2 className="font-heading text-[19px] font-extrabold text-ink">
                            Pengambilan & Pembayaran
                        </h2>

                        <dl className="mt-4 space-y-2.5 border-b border-line/60 pb-4 text-sm">
                            <div className="flex justify-between text-subtle">
                                <dt>Total item</dt>
                                <dd className="font-semibold text-ink tabular-nums">
                                    {summary.total_items} item
                                </dd>
                            </div>
                            <div className="flex justify-between text-subtle">
                                <dt>Subtotal produk</dt>
                                <dd className="font-semibold text-ink tabular-nums">
                                    {formatRupiah(summary.total_price)}
                                </dd>
                            </div>
                            {pickupMethod === 'delivery' && (
                                <div className="flex justify-between text-brand">
                                    <dt>Biaya antar sekolah</dt>
                                    <dd className="font-semibold tabular-nums">
                                        {feeLabel}
                                    </dd>
                                </div>
                            )}
                            <div className="flex justify-between border-t border-line/60 pt-3">
                                <dt className="font-semibold text-ink">
                                    Total bayar
                                </dt>
                                <dd className="font-heading text-xl font-extrabold text-ink tabular-nums">
                                    {formatRupiah(grandTotal)}
                                </dd>
                            </div>
                        </dl>

                        <Form
                            id={CHECKOUT_FORM_ID}
                            {...checkout.form()}
                            disableWhileProcessing
                            onSubmit={() => {
                                checkoutSubmittingRef.current = true;
                            }}
                            className="mt-5 space-y-5"
                        >
                            {({ processing, errors }) => (
                                <>
                                    {buyNowItem ? (
                                        <>
                                            <input
                                                type="hidden"
                                                name="buy_now_product_id"
                                                value={buyNowItem.product.id}
                                                readOnly
                                            />
                                            <input
                                                type="hidden"
                                                name="buy_now_quantity"
                                                value={buyNowItem.quantity}
                                                readOnly
                                            />
                                            {buyNowItem.variant && (
                                                <input
                                                    type="hidden"
                                                    name="buy_now_variant_id"
                                                    value={
                                                        buyNowItem.variant.id
                                                    }
                                                    readOnly
                                                />
                                            )}
                                        </>
                                    ) : (
                                        items.map((item) => (
                                            <input
                                                key={item.id}
                                                type="hidden"
                                                name="selected_cart_item_ids[]"
                                                value={item.id}
                                                readOnly
                                            />
                                        ))
                                    )}

                                    <fieldset className="space-y-2.5">
                                        <legend className="text-sm font-semibold text-ink">
                                            Metode pengambilan
                                        </legend>
                                        <div className="grid gap-2.5">
                                            <Label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-[16px] border border-line/60 bg-canvas p-3.5 transition-colors focus-within:ring-2 focus-within:ring-brand has-checked:border-brand has-checked:ring-1 has-checked:ring-brand">
                                                <input
                                                    type="radio"
                                                    name="pickup_method"
                                                    value="pickup"
                                                    checked={
                                                        pickupMethod ===
                                                        'pickup'
                                                    }
                                                    onChange={() =>
                                                        setPickupMethod(
                                                            'pickup',
                                                        )
                                                    }
                                                    className="mt-1 size-4 accent-brand"
                                                />
                                                <span className="flex min-w-0 gap-2.5">
                                                    <MapPin
                                                        className="mt-0.5 size-4 shrink-0 text-brand"
                                                        aria-hidden="true"
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-ink">
                                                            Ambil di tempat
                                                        </span>
                                                        <span className="block text-xs leading-5 text-subtle">
                                                            Ambil langsung di
                                                            titik pickup sekolah
                                                            tanpa biaya antar.
                                                        </span>
                                                    </span>
                                                </span>
                                            </Label>

                                            <Label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-[16px] border border-line/60 bg-canvas p-3.5 transition-colors focus-within:ring-2 focus-within:ring-brand has-checked:border-brand has-checked:ring-1 has-checked:ring-brand">
                                                <input
                                                    type="radio"
                                                    name="pickup_method"
                                                    value="delivery"
                                                    checked={
                                                        pickupMethod ===
                                                        'delivery'
                                                    }
                                                    onChange={() =>
                                                        setPickupMethod(
                                                            'delivery',
                                                        )
                                                    }
                                                    className="mt-1 size-4 accent-brand"
                                                />
                                                <span className="flex min-w-0 gap-2.5">
                                                    <Truck
                                                        className="mt-0.5 size-4 shrink-0 text-brand"
                                                        aria-hidden="true"
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-ink">
                                                            Diantar di area
                                                            sekolah
                                                        </span>
                                                        <span className="block text-xs leading-5 text-subtle">
                                                            Tulis lokasi kelas
                                                            atau titik titip
                                                            yang jelas.
                                                        </span>
                                                    </span>
                                                </span>
                                            </Label>
                                        </div>
                                        <InputError
                                            message={errors.pickup_method}
                                        />

                                        {pickupMethod === 'delivery' &&
                                            zones.length > 0 && (
                                                <div
                                                    role="radiogroup"
                                                    aria-label="Zona pengantaran"
                                                    className="space-y-2 pt-1"
                                                >
                                                    <p className="text-sm font-semibold text-ink">
                                                        Zona pengantaran
                                                    </p>
                                                    {zones.map((option) => (
                                                        <Label
                                                            key={option.id}
                                                            className="flex cursor-pointer items-start gap-3 rounded-[16px] border border-line/60 bg-canvas p-3.5 transition-colors focus-within:ring-2 focus-within:ring-brand has-checked:border-brand has-checked:ring-1 has-checked:ring-brand"
                                                        >
                                                            <input
                                                                type="radio"
                                                                name="delivery_zone_id"
                                                                value={
                                                                    option.id
                                                                }
                                                                checked={
                                                                    zoneId ===
                                                                    option.id
                                                                }
                                                                onChange={() =>
                                                                    setZoneId(
                                                                        option.id,
                                                                    )
                                                                }
                                                                required
                                                                className="mt-0.5 size-4 accent-brand"
                                                            />
                                                            <span className="min-w-0 flex-1">
                                                                <span className="block text-sm font-semibold text-ink">
                                                                    {
                                                                        option.name
                                                                    }
                                                                </span>
                                                                <span className="block text-xs leading-5 font-normal text-subtle">
                                                                    {[
                                                                        option.covers,
                                                                        option.eta,
                                                                        option.breaks_only &&
                                                                            'Diantar saat istirahat',
                                                                    ]
                                                                        .filter(
                                                                            Boolean,
                                                                        )
                                                                        .join(
                                                                            ' · ',
                                                                        )}
                                                                </span>
                                                            </span>
                                                            <span className="text-sm font-bold text-ink tabular-nums">
                                                                {zoneFee(
                                                                    option,
                                                                ) > 0
                                                                    ? formatRupiah(
                                                                          zoneFee(
                                                                              option,
                                                                          ),
                                                                      )
                                                                    : 'Gratis'}
                                                            </span>
                                                        </Label>
                                                    ))}
                                                    <InputError
                                                        message={
                                                            errors.delivery_zone_id
                                                        }
                                                    />
                                                </div>
                                            )}

                                        {pickupMethod === 'delivery' && (
                                            <div className="space-y-2 pt-1">
                                                <Label htmlFor="pickup_location">
                                                    Lokasi pengantaran
                                                </Label>
                                                <Textarea
                                                    id="pickup_location"
                                                    name="pickup_location"
                                                    value={pickupLocation}
                                                    maxLength={
                                                        zones.length > 0
                                                            ? 160
                                                            : 255
                                                    }
                                                    onChange={(event) =>
                                                        setPickupLocation(
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Contoh: ruang piket gedung A, depan kelas XI RPL 1, atau pos satpam."
                                                    required
                                                />
                                                <InputError
                                                    message={
                                                        errors.pickup_location
                                                    }
                                                />
                                            </div>
                                        )}
                                    </fieldset>

                                    <div className="space-y-2">
                                        <p className="text-sm font-semibold text-ink">
                                            Metode pembayaran
                                        </p>
                                        <input
                                            type="hidden"
                                            name="payment_method"
                                            value="cash"
                                            readOnly
                                        />
                                        <div className="flex items-start gap-3 rounded-[16px] bg-brand-soft p-3.5">
                                            <CreditCard
                                                className="mt-0.5 size-4 shrink-0 text-brand"
                                                aria-hidden="true"
                                            />
                                            <div>
                                                <p className="text-sm font-semibold text-ink">
                                                    Pembayaran Tunai
                                                </p>
                                                <p className="mt-0.5 text-xs leading-5 text-subtle">
                                                    Bayar langsung saat pesanan
                                                    diambil atau diantar.
                                                    Penjual atau petugas piket
                                                    akan mengonfirmasi pelunasan
                                                    setelah tunai diterima.
                                                </p>
                                            </div>
                                        </div>
                                        <InputError
                                            message={errors.payment_method}
                                        />
                                    </div>

                                    {hasInvalidStock && (
                                        <Alert variant="compact" tone="danger">
                                            Ada item dengan stok tidak cukup.
                                            Perbarui jumlah di keranjang
                                            terlebih dahulu.
                                        </Alert>
                                    )}
                                    {hasInvalidPreOrder && (
                                        <Alert variant="compact" tone="danger">
                                            Ada item pre-order yang melewati
                                            batas waktu atau di bawah minimal.
                                            Perbarui item di keranjang terlebih
                                            dahulu.
                                        </Alert>
                                    )}
                                    <InputError message={errors.cart} />

                                    <Button
                                        type="button"
                                        onClick={reviewOrder}
                                        disabled={
                                            processing ||
                                            items.length === 0 ||
                                            hasBlockingIssue
                                        }
                                        className="hidden w-full rounded-full lg:inline-flex"
                                    >
                                        {processing && <Spinner />}
                                        Buat Pesanan
                                    </Button>
                                </>
                            )}
                        </Form>
                    </section>
                </div>
            </div>

            {/* Mobile Sticky Checkout CTA (BottomNav auto-hidden on /checkout) */}
            {items.length > 0 && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-white/85 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[20px] lg:hidden">
                    <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-subtle">
                                Total bayar
                            </p>
                            <p className="truncate font-heading text-lg font-extrabold text-ink tabular-nums">
                                {formatRupiah(grandTotal)}
                            </p>
                        </div>

                        <Button
                            type="button"
                            onClick={reviewOrder}
                            disabled={items.length === 0 || hasBlockingIssue}
                            className="shrink-0 rounded-full px-6"
                        >
                            Buat Pesanan
                        </Button>
                    </div>
                </div>
            )}

            {/* SmeCart "Buyer Cart · Confirm Order" */}
            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <AlertDialogContent
                    variant="modal"
                    className="sm:max-w-[560px]"
                >
                    <ModalHead icon={ShoppingBag}>
                        <AlertDialogTitle>Buat pesanan?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {outlets.length > 1
                                ? `${outlets.length} outlet · masing-masing menyiapkan pesanannya sendiri`
                                : `${summary.total_items} item dari ${outlets[0]?.name ?? 'outlet'}`}
                        </AlertDialogDescription>
                    </ModalHead>

                    <ul className="flex flex-col gap-2">
                        {outlets.map((outlet) => (
                            <li
                                key={outlet.name}
                                className="flex items-center gap-3 rounded-[20px] bg-canvas px-4 py-3"
                            >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-ink">
                                    <Store
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-[13px] font-bold text-ink">
                                        {outlet.name}
                                    </p>
                                    <p className="truncate text-xs font-medium text-subtle">
                                        {outlet.items
                                            .map(
                                                (item) =>
                                                    `${item.quantity}× ${item.product.name}`,
                                            )
                                            .join(', ')}
                                    </p>
                                    <p className="truncate text-xs font-medium text-subtle">
                                        {pickupMethod === 'delivery'
                                            ? `Diantar ke ${zone ? `${zone.name} · ` : ''}${pickupLocation}`
                                            : `Ambil di counter ${outlet.place}`}
                                    </p>
                                </div>
                                <p className="text-[13px] font-extrabold text-ink tabular-nums">
                                    {formatRupiah(
                                        outlet.items.reduce(
                                            (sum, item) => sum + item.subtotal,
                                            0,
                                        ),
                                    )}
                                </p>
                            </li>
                        ))}
                    </ul>

                    <ModalSummary
                        rows={[
                            { label: 'Pembayaran', value: 'Tunai' },
                            ...(pickupMethod === 'delivery'
                                ? [
                                      {
                                          label: 'Biaya antar',
                                          value: feeLabel,
                                      },
                                  ]
                                : []),
                            {
                                label: 'Total bayar',
                                value: formatRupiah(grandTotal),
                                strong: true,
                                valueClassName: 'text-lg',
                            },
                        ]}
                    />

                    <ModalNotice tone="info">
                        Bayar tunai saat pesanan{' '}
                        {pickupMethod === 'delivery' ? 'diantar' : 'diambil'}.
                    </ModalNotice>

                    <AlertDialogFooter>
                        <AlertDialogCancel asChild>
                            <Button type="button" variant="outline">
                                Periksa lagi
                            </Button>
                        </AlertDialogCancel>
                        <Button type="button" onClick={placeOrder}>
                            <Check className="size-4" aria-hidden="true" />
                            Buat pesanan
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
                open={leaveDialogOpen}
                onOpenChange={(open) => {
                    setLeaveDialogOpen(open);

                    if (!open) {
                        setPendingLeaveUrl(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <ModalHead tone="warning">
                        <AlertDialogTitle>
                            Tinggalkan halaman konfirmasi?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Pesanan belum dibuat. Jika keluar sekarang, kamu
                            perlu mengulang checkout dari keranjang atau halaman
                            produk.
                        </AlertDialogDescription>
                    </ModalHead>
                    <AlertDialogFooter>
                        <AlertDialogAction asChild>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={continuePendingNavigation}
                            >
                                Tinggalkan
                            </Button>
                        </AlertDialogAction>
                        <AlertDialogCancel asChild>
                            <Button type="button">Tetap di sini</Button>
                        </AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
