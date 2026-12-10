import { Link, router } from '@inertiajs/react';
import { ArrowRight, CircleCheck, Package, Plus, Store } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { QuickAddDialog } from '@/components/buyer/quick-add-dialog';
import type { ProductCardProduct } from '@/components/product/product-card';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalGroup, ModalHead, ModalStepper } from '@/components/ui/modal-kit';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import { index as cartIndex } from '@/routes/cart';
import { update as updateCartItem } from '@/routes/cart/items';

export type AddedToCart = {
    items: {
        id: number;
        product_id: number;
        variant_id: number | null;
        name: string;
        variant: string | null;
        image: string | null;
        quantity: number;
        unit_price: number;
        max: number;
    }[];
    others: ProductCardProduct[];
};

function Thumb({
    image,
    className,
}: {
    image: string | null;
    className: string;
}) {
    const src = productImageUrl(image);

    return (
        <span
            className={`flex shrink-0 items-center justify-center overflow-hidden bg-canvas text-subtle ${className}`}
        >
            {src ? (
                <img src={src} alt="" className="size-full object-cover" />
            ) : (
                <Package className="size-5" aria-hidden="true" />
            )}
        </span>
    );
}

/** SmeCart "Buyer Product Detail · Added to Cart" (bottom sheet on phones). */
export function AddedToCartDrawer({
    open,
    onOpenChange,
    summary,
    outlet,
    data,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    summary: string;
    outlet: string;
    data: AddedToCart;
}) {
    const [busy, setBusy] = useState(false);
    const [quickAdd, setQuickAdd] = useState<ProductCardProduct | null>(null);
    const count = data.items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = data.items.reduce(
        (sum, item) => sum + item.quantity * item.unit_price,
        0,
    );

    const changeQuantity = (id: number, quantity: number) => {
        router.put(
            updateCartItem(id).url,
            { quantity },
            {
                only: ['added_to_cart', 'errors'],
                preserveScroll: true,
                preserveState: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onError: (errors) =>
                    toast.error(
                        Object.values(errors)[0] ?? 'Gagal mengubah jumlah.',
                    ),
            },
        );
    };

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent variant="drawer">
                    <ModalHead icon={CircleCheck} tone="success">
                        <DialogTitle>Masuk keranjang</DialogTitle>
                        <DialogDescription>{summary}</DialogDescription>
                    </ModalHead>

                    <section className="flex flex-col gap-3">
                        <p className="flex items-center gap-2.5 text-[13px] font-extrabold text-ink">
                            <Store className="size-4" aria-hidden="true" />
                            <span className="min-w-0 truncate">{outlet}</span>
                        </p>
                        {data.items.map((item) => (
                            <div
                                key={item.id}
                                className="flex items-center gap-3"
                            >
                                <Thumb
                                    image={item.image}
                                    className="size-12 rounded-[14px]"
                                />
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <p className="truncate text-[13px] font-bold text-ink">
                                        {item.name}
                                    </p>
                                    {item.variant && (
                                        <p className="truncate text-xs font-medium text-subtle">
                                            {item.variant}
                                        </p>
                                    )}
                                    <p className="text-[13px] font-extrabold text-ink tabular-nums sm:hidden">
                                        {formatRupiah(
                                            item.unit_price * item.quantity,
                                        )}
                                    </p>
                                </div>
                                <ModalStepper
                                    label={`Jumlah ${item.name}`}
                                    value={item.quantity}
                                    max={Math.max(item.max, 1)}
                                    disabled={busy}
                                    onChange={(quantity) =>
                                        changeQuantity(item.id, quantity)
                                    }
                                />
                                <p className="min-w-[72px] text-right text-[13px] font-extrabold text-ink tabular-nums max-sm:hidden">
                                    {formatRupiah(
                                        item.unit_price * item.quantity,
                                    )}
                                </p>
                            </div>
                        ))}
                    </section>

                    {data.others.length > 0 && (
                        <ModalGroup label={`Lainnya dari ${outlet}`}>
                            <div className="grid grid-cols-3 gap-2.5">
                                {data.others.map((product) => (
                                    <div
                                        key={product.id}
                                        className="flex min-w-0 flex-col gap-1.5"
                                    >
                                        <Thumb
                                            image={product.image}
                                            className="h-24 w-full rounded-[18px]"
                                        />
                                        <p className="truncate text-xs font-bold text-ink">
                                            {product.name}
                                        </p>
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="truncate text-xs font-extrabold text-ink tabular-nums">
                                                {formatRupiah(product.price)}
                                            </span>
                                            <button
                                                type="button"
                                                aria-label={`Tambah ${product.name}`}
                                                disabled={
                                                    !product.is_pre_order &&
                                                    product.stock <= 0
                                                }
                                                onClick={() =>
                                                    setQuickAdd(product)
                                                }
                                                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-white outline-none hover:bg-brand focus-visible:ring-2 focus-visible:ring-brand/35 disabled:bg-line disabled:text-subtle"
                                            >
                                                <Plus className="size-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ModalGroup>
                    )}

                    <div className="flex items-center justify-between gap-3 rounded-[20px] bg-canvas px-4 py-3.5">
                        <span className="text-[13px] font-medium text-subtle">
                            Subtotal · {count} item
                        </span>
                        <span className="text-lg font-extrabold text-ink tabular-nums">
                            {formatRupiah(subtotal)}
                        </span>
                    </div>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">
                                Lanjut belanja
                            </Button>
                        </DialogClose>
                        <Button asChild>
                            <Link href={cartIndex()}>
                                <ArrowRight
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Ke keranjang
                            </Link>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {quickAdd && (
                <QuickAddDialog
                    product={quickAdd}
                    open
                    onOpenChange={(next) => !next && setQuickAdd(null)}
                    onAdded={() => router.reload({ only: ['added_to_cart'] })}
                />
            )}
        </>
    );
}
