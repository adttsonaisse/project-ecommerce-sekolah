import { router } from '@inertiajs/react';
import { Package, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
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
import {
    ModalField,
    ModalGroup,
    ModalHead,
    ModalPill,
    ModalStepper,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import { store as storeCartItem } from '@/routes/cart/items';

/** SmeCart "Buyer Home · Quick Add" (bottom sheet on phones). */
export function QuickAddDialog({
    product,
    open,
    onOpenChange,
    onAdded,
}: {
    product: ProductCardProduct;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAdded?: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <QuickAddBody
                    product={product}
                    onAdded={() => {
                        onOpenChange(false);
                        onAdded?.();
                    }}
                />
            </DialogContent>
        </Dialog>
    );
}

function QuickAddBody({
    product,
    onAdded,
}: {
    product: ProductCardProduct;
    onAdded: () => void;
}) {
    const variants = product.variants ?? [];
    const minQuantity = product.is_pre_order
        ? Math.max(1, product.pre_order_min_quantity ?? 1)
        : 1;
    const [variantId, setVariantId] = useState<number | null>(
        variants.find((item) => product.is_pre_order || item.stock > 0)?.id ??
            null,
    );
    const [quantity, setQuantity] = useState(minQuantity);
    const [note, setNote] = useState('');
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const [imageFailed, setImageFailed] = useState(false);

    const variant = variants.find((item) => item.id === variantId) ?? null;
    const price = variant?.price ?? product.price;
    const stock = variants.length > 0 ? (variant?.stock ?? 0) : product.stock;
    const max = product.is_pre_order ? 1000 : Math.max(1, stock);
    const src = productImageUrl(product.image);

    const add = () => {
        router.post(
            storeCartItem(product.slug).url,
            {
                quantity,
                ...(variant ? { variant_id: variant.id } : {}),
                ...(note.trim() ? { note: note.trim() } : {}),
            },
            {
                preserveScroll: true,
                preserveUrl: true,
                preserveState: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => {
                    toast.success('Produk ditambahkan ke keranjang');
                    onAdded();
                },
                onError: (errors) =>
                    setError(
                        Object.values(errors)[0] ??
                            'Gagal menambahkan ke keranjang.',
                    ),
            },
        );
    };

    return (
        <>
            <ModalHead icon={ShoppingCart}>
                <DialogTitle>{product.name}</DialogTitle>
                <DialogDescription>
                    {product.owner.name ?? 'Toko Sekolah'} ·{' '}
                    {formatRupiah(price)}
                </DialogDescription>
            </ModalHead>

            <div className="h-[170px] shrink-0 overflow-hidden rounded-[24px] bg-canvas max-sm:hidden">
                {src && !imageFailed ? (
                    <img
                        src={src}
                        alt=""
                        onError={() => setImageFailed(true)}
                        className="size-full object-cover"
                    />
                ) : (
                    <span className="flex size-full items-center justify-center text-subtle">
                        <Package className="size-9" aria-hidden="true" />
                    </span>
                )}
            </div>

            {variants.length > 0 && (
                <ModalGroup label={product.variant_label ?? 'Varian'}>
                    <div className="flex flex-wrap gap-2">
                        {variants.map((item) => {
                            const soldOut =
                                !product.is_pre_order && item.stock <= 0;

                            return (
                                <ModalPill
                                    key={item.id}
                                    selected={item.id === variantId}
                                    disabled={soldOut}
                                    title={soldOut ? 'Stok habis' : undefined}
                                    onClick={() => {
                                        setVariantId(item.id);
                                        setError(undefined);
                                        setQuantity((current) =>
                                            product.is_pre_order
                                                ? current
                                                : Math.min(
                                                      current,
                                                      Math.max(1, item.stock),
                                                  ),
                                        );
                                    }}
                                >
                                    {item.name}
                                </ModalPill>
                            );
                        })}
                    </div>
                </ModalGroup>
            )}

            <ModalField label="Catatan untuk penjual" htmlFor="quick-add-note">
                <input
                    id="quick-add-note"
                    data-slot="input"
                    value={note}
                    maxLength={255}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Contoh: tanpa es, tambah gelas"
                    className="h-11 w-full rounded-full border border-line bg-white px-4 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
                />
            </ModalField>

            <p className="text-xs font-medium text-subtle">
                {product.is_pre_order
                    ? `Pre-order${minQuantity > 1 ? ` · minimal ${minQuantity} item` : ''}`
                    : `Sisa stok ${stock}`}
            </p>
            <InputError message={error} />

            <DialogFooter>
                <ModalStepper
                    value={quantity}
                    onChange={setQuantity}
                    min={minQuantity}
                    max={max}
                    className="mr-auto"
                />
                <DialogClose asChild>
                    <Button
                        type="button"
                        variant="outline"
                        className="max-sm:hidden"
                    >
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    onClick={add}
                    disabled={
                        processing || (variants.length > 0 && variant === null)
                    }
                >
                    {processing ? (
                        <Spinner className="size-4" />
                    ) : (
                        <ShoppingCart className="size-4" aria-hidden="true" />
                    )}
                    Tambah · {formatRupiah(price * quantity)}
                </Button>
            </DialogFooter>
        </>
    );
}
