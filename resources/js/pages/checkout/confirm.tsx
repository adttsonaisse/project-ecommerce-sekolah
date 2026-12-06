import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CreditCard,
    MapPin,
    Package,
    ShoppingCart,
    Store,
    Truck,
    User,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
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

type Props = {
    items: CheckoutItem[];
    summary: {
        total_items: number;
        total_price: number;
        delivery_fee_tiers: DeliveryFeeTier[];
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
    const deliveryFee = matchedTier?.fee ?? 0;
    const grandTotal = summary.total_price + deliveryFee;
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
    const buyNowItem =
        items.find((item) => item.source === 'buy_now') ?? null;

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

            if (event.detail.visit.method !== 'get' || event.detail.visit.prefetch) {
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

    return (
        <>
            <Head title="Konfirmasi Pembayaran" />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 pb-32 sm:px-6 lg:px-8 lg:pb-10">
                <header className="flex flex-col gap-4 border-b border-[#E6E2D8] pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                            Konfirmasi Pesanan
                        </h1>
                        <p className="text-sm text-[#4B5563]">
                            Periksa kembali daftar item dan pilih cara pengambilan
                            sebelum membuat pesanan.
                        </p>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="w-fit border-[#E6E2D8]"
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
                        <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5">
                            <h2 className="font-heading flex items-center gap-2 text-base font-bold text-[#111827]">
                                <User
                                    className="size-4.5 text-[#0059B8]"
                                    aria-hidden="true"
                                />
                                Data Pemesan
                            </h2>
                            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                                <div className="rounded-xl bg-[#FAF9F6] p-3.5">
                                    <dt className="text-xs font-semibold text-[#57534E]">
                                        Nama
                                    </dt>
                                    <dd className="mt-1 font-semibold text-[#111827]">
                                        {buyer?.name ?? '-'}
                                    </dd>
                                </div>
                                <div className="rounded-xl bg-[#FAF9F6] p-3.5">
                                    <dt className="text-xs font-semibold text-[#57534E]">
                                        Email
                                    </dt>
                                    <dd className="mt-1 font-semibold break-all text-[#111827]">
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
                                className="border-[#E6E2D8]"
                            />
                        ) : (
                            <section className="space-y-3">
                                <h2 className="font-heading text-base font-bold text-[#111827]">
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
                                            className="flex gap-3.5 rounded-2xl border border-[#E6E2D8] bg-white p-4"
                                        >
                                            <div className="size-20 shrink-0 overflow-hidden rounded-xl border border-[#E6E2D8] bg-[#F3F1EC]">
                                                {src ? (
                                                    <img
                                                        src={src}
                                                        alt={item.product.name}
                                                        width={80}
                                                        height={80}
                                                        loading="lazy"
                                                        className="size-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex size-full items-center justify-center bg-[#EDF4FC] text-[#004999]">
                                                        <Package
                                                            className="size-6"
                                                            aria-hidden="true"
                                                        />
                                                    </div>
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1 space-y-1">
                                                <p className="font-heading line-clamp-2 text-sm font-bold text-[#111827] sm:text-base">
                                                    {item.product.name}
                                                </p>
                                                <p className="flex items-center gap-1.5 text-xs text-[#57534E]">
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
                                                <p className="flex items-center gap-1.5 text-xs text-[#57534E]">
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
                                                                ? 'text-[#991B1B]'
                                                                : 'text-[#57534E]',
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
                                                    <span className="font-heading font-bold text-[#111827] tabular-nums">
                                                        {formatRupiah(
                                                            item.subtotal,
                                                        )}
                                                    </span>
                                                </div>

                                                {item.is_valid === false &&
                                                    !!item.invalid_reasons
                                                        ?.length && (
                                                        <p className="mt-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2]/60 px-2.5 py-1.5 text-xs font-medium text-[#991B1B]">
                                                            {
                                                                item
                                                                    .invalid_reasons[0]
                                                            }
                                                        </p>
                                                    )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </section>
                        )}
                    </div>

                    {/* Payment & Pickup Form */}
                    <section className="h-fit rounded-2xl border border-[#E6E2D8] bg-white p-5 sm:p-6 lg:sticky lg:top-24">
                        <h2 className="font-heading text-lg font-bold text-[#111827]">
                            Pengambilan & Pembayaran
                        </h2>

                        <dl className="mt-4 space-y-2.5 border-b border-[#F3F1EC] pb-4 text-sm">
                            <div className="flex justify-between text-[#4B5563]">
                                <dt>Total item</dt>
                                <dd className="font-semibold text-[#111827] tabular-nums">
                                    {summary.total_items} item
                                </dd>
                            </div>
                            <div className="flex justify-between text-[#4B5563]">
                                <dt>Subtotal produk</dt>
                                <dd className="font-semibold text-[#111827] tabular-nums">
                                    {formatRupiah(summary.total_price)}
                                </dd>
                            </div>
                            {pickupMethod === 'delivery' && (
                                <div className="flex justify-between text-[#0059B8]">
                                    <dt>Biaya antar sekolah</dt>
                                    <dd className="font-semibold tabular-nums">
                                        {deliveryFee > 0
                                            ? formatRupiah(deliveryFee)
                                            : 'Gratis'}
                                    </dd>
                                </div>
                            )}
                            <div className="flex justify-between border-t border-[#F3F1EC] pt-3">
                                <dt className="font-semibold text-[#111827]">
                                    Total bayar
                                </dt>
                                <dd className="font-heading text-xl font-bold text-[#111827] tabular-nums">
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
                                        <legend className="text-sm font-semibold text-[#111827]">
                                            Metode pengambilan
                                        </legend>
                                        <div className="grid gap-2.5">
                                            <Label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-[#E6E2D8] bg-white p-3.5 transition-colors focus-within:ring-2 focus-within:ring-[#0059B8] hover:bg-[#FAF9F6] has-checked:border-[#0059B8] has-checked:bg-[#EDF4FC]/60">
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
                                                    className="mt-1 size-4 accent-[#0059B8]"
                                                />
                                                <span className="flex min-w-0 gap-2.5">
                                                    <MapPin
                                                        className="mt-0.5 size-4 shrink-0 text-[#0059B8]"
                                                        aria-hidden="true"
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-[#111827]">
                                                            Ambil di tempat
                                                        </span>
                                                        <span className="block text-xs leading-5 text-[#57534E]">
                                                            Ambil langsung di
                                                            titik pickup sekolah
                                                            tanpa biaya antar.
                                                        </span>
                                                    </span>
                                                </span>
                                            </Label>

                                            <Label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-[#E6E2D8] bg-white p-3.5 transition-colors focus-within:ring-2 focus-within:ring-[#0059B8] hover:bg-[#FAF9F6] has-checked:border-[#0059B8] has-checked:bg-[#EDF4FC]/60">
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
                                                    className="mt-1 size-4 accent-[#0059B8]"
                                                />
                                                <span className="flex min-w-0 gap-2.5">
                                                    <Truck
                                                        className="mt-0.5 size-4 shrink-0 text-[#0059B8]"
                                                        aria-hidden="true"
                                                    />
                                                    <span>
                                                        <span className="block text-sm font-semibold text-[#111827]">
                                                            Diantar di area
                                                            sekolah
                                                        </span>
                                                        <span className="block text-xs leading-5 text-[#57534E]">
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

                                        {pickupMethod === 'delivery' && (
                                            <div className="space-y-2 pt-1">
                                                <Label htmlFor="pickup_location">
                                                    Lokasi pengantaran
                                                </Label>
                                                <Textarea
                                                    id="pickup_location"
                                                    name="pickup_location"
                                                    value={pickupLocation}
                                                    onChange={(event) =>
                                                        setPickupLocation(
                                                            event.target.value,
                                                        )
                                                    }
                                                    className="border-[#E6E2D8]"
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
                                        <p className="text-sm font-semibold text-[#111827]">
                                            Metode pembayaran
                                        </p>
                                        <input
                                            type="hidden"
                                            name="payment_method"
                                            value="cash"
                                            readOnly
                                        />
                                        <div className="flex items-start gap-3 rounded-xl border border-[#C7DEF9] bg-[#EDF4FC] p-3.5">
                                            <CreditCard
                                                className="mt-0.5 size-4 shrink-0 text-[#004999]"
                                                aria-hidden="true"
                                            />
                                            <div>
                                                <p className="text-sm font-semibold text-[#111827]">
                                                    Pembayaran Tunai
                                                </p>
                                                <p className="mt-0.5 text-xs leading-5 text-[#4B5563]">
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
                                        <p className="rounded-xl border border-[#FECACA] bg-[#FEE2E2]/60 px-3 py-2 text-xs font-medium text-[#991B1B]">
                                            Ada item dengan stok tidak cukup.
                                            Perbarui jumlah di keranjang
                                            terlebih dahulu.
                                        </p>
                                    )}
                                    {hasInvalidPreOrder && (
                                        <p className="rounded-xl border border-[#FECACA] bg-[#FEE2E2]/60 px-3 py-2 text-xs font-medium text-[#991B1B]">
                                            Ada item pre-order yang melewati
                                            batas waktu atau di bawah minimal.
                                            Perbarui item di keranjang terlebih
                                            dahulu.
                                        </p>
                                    )}
                                    <InputError message={errors.cart} />

                                    <Button
                                        type="submit"
                                        disabled={
                                            processing ||
                                            items.length === 0 ||
                                            hasBlockingIssue
                                        }
                                        className="hidden w-full lg:inline-flex"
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
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6E2D8] bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-sm lg:hidden">
                    <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-[#57534E]">
                                Total bayar
                            </p>
                            <p className="font-heading truncate text-lg font-bold text-[#111827] tabular-nums">
                                {formatRupiah(grandTotal)}
                            </p>
                        </div>

                        <Button
                            type="submit"
                            form={CHECKOUT_FORM_ID}
                            disabled={items.length === 0 || hasBlockingIssue}
                            className="shrink-0 px-6"
                        >
                            Buat Pesanan
                        </Button>
                    </div>
                </div>
            )}

            <AlertDialog
                open={leaveDialogOpen}
                onOpenChange={(open) => {
                    setLeaveDialogOpen(open);

                    if (!open) {
                        setPendingLeaveUrl(null);
                    }
                }}
            >
                <AlertDialogContent className="rounded-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Tinggalkan halaman konfirmasi?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Pesanan belum dibuat. Jika keluar sekarang, kamu
                            perlu mengulang checkout dari keranjang atau halaman
                            produk.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel asChild>
                            <Button type="button" variant="outline">
                                Tetap di Halaman
                            </Button>
                        </AlertDialogCancel>
                        <AlertDialogAction asChild>
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={continuePendingNavigation}
                            >
                                Tinggalkan
                            </Button>
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
