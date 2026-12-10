import { Head, router } from '@inertiajs/react';
import { Check, Handshake, PackageOpen, Plus, Send, Store } from 'lucide-react';
import { useState } from 'react';
import { BuyerPage, BuyerPageTitle } from '@/components/buyer/buyer-page';
import { ConfirmDialog } from '@/components/confirm-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    ModalField,
    ModalHead,
    modalInputClass,
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { WorkspaceEmptyState } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import {
    CONSIGNMENT_TAG,
    cutOf,
    paidNote,
    UNSOLD_LABEL,
} from '@/lib/store-consignment';
import type { StoreConsignment } from '@/lib/store-consignment';
import { cn } from '@/lib/utils';
import {
    agree,
    end,
    index as consignmentsIndex,
    refuse,
    store,
} from '@/routes/consignments';

type Shop = { id: number; name: string };

type Props = {
    consignments: StoreConsignment[];
    stores: Shop[];
};

export default function StoreConsignments({ consignments, stores }: Props) {
    return (
        <>
            <Head title="Titip Jual" />
            <BuyerPage>
                <BuyerPageTitle
                    title="Titip jual"
                    subtitle="Jual barangmu lewat toko lain di sekolah"
                    actions={<ApplyDrawer stores={stores} />}
                />

                {consignments.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={Handshake}
                        title="Belum ada titipan"
                        description="Ajukan barangmu ke salah satu toko. Kalau disetujui, tokonya yang menjualkan."
                    />
                ) : (
                    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {consignments.map((item) => (
                            <ConsignmentCard key={item.id} item={item} />
                        ))}
                    </ul>
                )}
            </BuyerPage>
        </>
    );
}

function ConsignmentCard({ item }: { item: StoreConsignment }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const waiting = item.status.code === 'applied';
    const offered = item.status.code === 'offered';
    const rate = item.commission_rate ?? 0;

    const answer = (url: string) =>
        router.post(
            url,
            {},
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onError: (errors) => setError(Object.values(errors)[0]),
            },
        );

    const rows: [string, string][] = [
        ['Harga jual', formatRupiah(item.price)],
        ['Jumlah per hari', `${item.daily_quantity} pcs`],
    ];

    if (item.commission_rate !== null) {
        rows.push([
            'Kamu dapat per barang',
            `${formatRupiah(item.price - cutOf(item.price, rate))} (komisi toko ${rate}%)`,
        ]);
    }

    if (item.unsold) {
        rows.push(['Tidak laku', UNSOLD_LABEL[item.unsold]]);
    }

    if (item.status.code === 'active' && item.price_now < item.price) {
        rows.push(['Harga hari ini (diskon)', formatRupiah(item.price_now)]);
    }

    if (item.status.code === 'active' || item.sold > 0) {
        rows.push(
            ['Terjual', `${item.sold} pcs`],
            ['Belum dibayar toko', formatRupiah(item.unpaid)],
            [
                'Sudah dibayar',
                [formatRupiah(item.paid), paidNote(item)]
                    .filter(Boolean)
                    .join(' · '),
            ],
        );
    }

    return (
        <li className="flex min-w-0 flex-col gap-3.5 rounded-[28px] bg-white p-5">
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-extrabold break-words text-ink">
                        {item.product_name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-subtle">
                        <Store
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                        />
                        <span className="truncate">{item.store}</span>
                    </p>
                </div>
                <span
                    className={cn(
                        'shrink-0 rounded-full px-3 py-[5px] text-xs font-bold',
                        CONSIGNMENT_TAG[item.status.code],
                    )}
                >
                    {waiting
                        ? 'Menunggu toko'
                        : offered
                          ? 'Perlu jawabanmu'
                          : item.status.label}
                </span>
            </div>

            <dl className="flex flex-col gap-1.5 rounded-[20px] bg-canvas px-4 py-3">
                {rows.map(([label, value]) => (
                    <div
                        key={label}
                        className="flex justify-between gap-3 text-xs"
                    >
                        <dt className="shrink-0 font-medium text-subtle">
                            {label}
                        </dt>
                        <dd className="text-right font-bold text-ink tabular-nums">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>

            {item.status.code === 'declined' && item.response && (
                <p className="rounded-[20px] bg-[#FEE2E2] px-4 py-3 text-xs leading-5 font-medium break-words text-[#991B1B]">
                    {item.response}
                </p>
            )}

            <InputError message={error} />

            {item.status.code === 'active' && (
                <ConfirmDialog
                    icon={PackageOpen}
                    tone="danger"
                    title="Akhiri titipan ini?"
                    description={`${item.product_name} berhenti dijual di toko ini. Ambil sisa barangmu, dan penjual tetap harus membayar yang sudah laku.`}
                    url={end(item.id).url}
                    submitLabel="Akhiri titipan"
                >
                    <Button
                        type="button"
                        variant="outline"
                        className="mt-auto rounded-full"
                    >
                        Akhiri titipan
                    </Button>
                </ConfirmDialog>
            )}

            {(waiting || offered) && (
                <div className="mt-auto flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => answer(refuse(item.id).url)}
                        className="flex-1 rounded-full"
                    >
                        {waiting ? 'Batalkan pengajuan' : 'Tidak jadi'}
                    </Button>
                    {offered && (
                        <Button
                            type="button"
                            disabled={busy}
                            onClick={() => answer(agree(item.id).url)}
                            className="flex-1 rounded-full"
                        >
                            {busy ? (
                                <Spinner className="size-4" />
                            ) : (
                                <Check className="size-4" aria-hidden="true" />
                            )}
                            Setuju
                        </Button>
                    )}
                </div>
            )}
        </li>
    );
}

function ApplyDrawer({ stores }: { stores: Shop[] }) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button" className="rounded-full">
                    <Plus className="size-4" aria-hidden="true" />
                    Ajukan titip
                </Button>
            </DialogTrigger>
            <DialogContent variant="drawer">
                <ApplyForm stores={stores} onDone={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

function ApplyForm({ stores, onDone }: { stores: Shop[]; onDone: () => void }) {
    const [shop, setShop] = useState('');
    const [product, setProduct] = useState('');
    const [quantity, setQuantity] = useState('');
    const [price, setPrice] = useState('');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const ready =
        shop !== '' &&
        product.trim() !== '' &&
        Number(quantity) > 0 &&
        Number(price) > 0;

    const submit = () =>
        router.post(
            store().url,
            {
                seller_id: shop,
                product_name: product.trim(),
                daily_quantity: quantity,
                price,
                note: note.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onDone,
                onError: setErrors,
            },
        );

    return (
        <form
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();

                if (ready && !saving) {
                    submit();
                }
            }}
        >
            <ModalHead icon={Handshake}>
                <DialogTitle>Ajukan titip jual</DialogTitle>
                <DialogDescription>
                    Tokonya yang menentukan komisi, kamu tinggal setuju atau
                    tidak
                </DialogDescription>
            </ModalHead>

            <ModalField label="Toko" htmlFor="apply-store">
                <select
                    id="apply-store"
                    value={shop}
                    onChange={(event) => setShop(event.target.value)}
                    className={modalInputClass}
                >
                    <option value="" disabled>
                        {stores.length === 0 ? 'Belum ada toko' : 'Pilih toko'}
                    </option>
                    {stores.map((option) => (
                        <option key={option.id} value={option.id}>
                            {option.name}
                        </option>
                    ))}
                </select>
                <InputError message={errors.seller_id} />
            </ModalField>

            <ModalField label="Produk" htmlFor="apply-product">
                <input
                    id="apply-product"
                    value={product}
                    maxLength={100}
                    onChange={(event) => setProduct(event.target.value)}
                    placeholder="Brownies kukus"
                    className={modalInputClass}
                />
                <InputError message={errors.product_name} />
            </ModalField>

            <div className="grid gap-3 sm:grid-cols-2">
                <ModalField
                    label="Jumlah per hari (pcs)"
                    htmlFor="apply-quantity"
                >
                    <input
                        id="apply-quantity"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={1000}
                        value={quantity}
                        onChange={(event) => setQuantity(event.target.value)}
                        placeholder="20"
                        className={modalInputClass}
                    />
                    <InputError message={errors.daily_quantity} />
                </ModalField>
                <ModalField label="Harga jual (Rp)" htmlFor="apply-price">
                    <input
                        id="apply-price"
                        type="number"
                        inputMode="numeric"
                        min={100}
                        value={price}
                        onChange={(event) => setPrice(event.target.value)}
                        placeholder="5000"
                        className={modalInputClass}
                    />
                    <InputError message={errors.price} />
                </ModalField>
            </div>

            <ModalField label="Catatan untuk toko" htmlFor="apply-note">
                <textarea
                    id="apply-note"
                    rows={3}
                    value={note}
                    maxLength={500}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Dibuat sendiri, tahan 2 hari, sudah ada label halal."
                    className={modalTextareaClass}
                />
                <InputError message={errors.note} />
            </ModalField>

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button type="submit" disabled={saving || !ready}>
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Send className="size-4" aria-hidden="true" />
                    )}
                    Kirim pengajuan
                </Button>
            </DialogFooter>
        </form>
    );
}

StoreConsignments.layout = {
    breadcrumbs: [{ title: 'Titip Jual', href: consignmentsIndex() }],
};
