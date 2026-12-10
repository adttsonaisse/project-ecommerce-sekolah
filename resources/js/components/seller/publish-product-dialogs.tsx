import { router } from '@inertiajs/react';
import {
    Check,
    FileText,
    Info,
    Minus,
    Send,
    Trash2,
    TriangleAlert,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { cn } from '@/lib/utils';
import { index as sellerProductsIndex } from '@/routes/seller/products';

type CheckItem = { label: string; ok: boolean };

const THIN_DESCRIPTION = 60;

/** Reads the product form as the seller left it. */
function readProductForm(form: HTMLFormElement, hasPhoto: boolean) {
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? '').trim();
    const image = data.get('image');
    const photo = hasPhoto || (image instanceof File && image.size > 0);
    const variants = [...data.keys()].filter((key) =>
        /^variants\[\d+\]\[name\]$/.test(key),
    ).length;
    const detailed = text('description').length >= THIN_DESCRIPTION;
    const items: CheckItem[] = [
        {
            label: photo
                ? 'Foto produk sudah ada'
                : 'Belum ada foto produk (disarankan)',
            ok: photo,
        },
        {
            label:
                variants > 0
                    ? `${variants} varian dengan harga sendiri`
                    : 'Harga dan stok sudah diisi',
            ok: true,
        },
        {
            label: detailed
                ? 'Deskripsi sudah lengkap'
                : 'Deskripsi masih singkat (disarankan lebih detail)',
            ok: detailed,
        },
    ];

    return { name: text('name'), items };
}

/**
 * Opens the SmeCart "Seller Add Product · Publish" and "· Discard" popups.
 * Place `<PublishProductDialogs />` with these props inside the product form.
 */
export function PublishProductDialogs({
    open,
    onOpenChange,
    hasPhoto = false,
    canSaveDraft,
    consignment = false,
}: {
    open: 'publish' | 'discard' | null;
    onOpenChange: (open: 'publish' | 'discard' | null) => void;
    /** The saved product already has a photo. */
    hasPhoto?: boolean;
    canSaveDraft: boolean;
    consignment?: boolean;
}) {
    const publishButton = useRef<HTMLButtonElement>(null);
    const draftButton = useRef<HTMLButtonElement>(null);
    const submitWith = (button: HTMLButtonElement | null) => {
        onOpenChange(null);
        button?.form?.requestSubmit(button);
    };
    const close = (next: boolean) => !next && onOpenChange(null);

    return (
        <>
            {/* The popups submit through these so the status travels along. */}
            <button
                ref={publishButton}
                type="submit"
                name="status"
                value="pending"
                hidden
            />
            <button
                ref={draftButton}
                type="submit"
                name="status"
                value="draft"
                hidden
            />

            <Dialog open={open === 'publish'} onOpenChange={close}>
                <DialogContent>
                    <PublishBody
                        form={() => publishButton.current?.form ?? null}
                        hasPhoto={hasPhoto}
                        consignment={consignment}
                        onPublish={() => submitWith(publishButton.current)}
                    />
                </DialogContent>
            </Dialog>

            <Dialog open={open === 'discard'} onOpenChange={close}>
                <DialogContent className="sm:max-w-[440px]">
                    <ModalHead icon={TriangleAlert} tone="warning">
                        <DialogTitle>Buang perubahan ini?</DialogTitle>
                        <DialogDescription>Belum disimpan</DialogDescription>
                    </ModalHead>
                    <p className="text-[13px] leading-5 font-medium text-subtle">
                        {canSaveDraft
                            ? 'Isian yang sudah kamu buat akan hilang. Simpan sebagai draft untuk menyelesaikannya nanti.'
                            : 'Isian yang sudah kamu ubah akan hilang dan tidak bisa dikembalikan.'}
                    </p>
                    <DialogFooter>
                        {canSaveDraft ? (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => submitWith(draftButton.current)}
                            >
                                <FileText
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Simpan draft
                            </Button>
                        ) : (
                            <DialogClose asChild>
                                <Button type="button" variant="outline">
                                    Lanjut edit
                                </Button>
                            </DialogClose>
                        )}
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={() => router.visit(sellerProductsIndex())}
                        >
                            <Trash2 className="size-4" aria-hidden="true" />
                            Buang
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function PublishBody({
    form,
    hasPhoto,
    consignment,
    onPublish,
}: {
    form: () => HTMLFormElement | null;
    hasPhoto: boolean;
    consignment: boolean;
    onPublish: () => void;
}) {
    const [summary] = useState(() => {
        const element = form();

        return element
            ? readProductForm(element, hasPhoto)
            : { name: 'produk', items: [] };
    });

    return (
        <>
            <ModalHead icon={Send}>
                <DialogTitle>
                    {consignment ? 'Titipkan' : 'Ajukan'} {summary.name}?
                </DialogTitle>
                <DialogDescription>
                    {consignment
                        ? 'Ditinjau admin jurusan sebelum tampil'
                        : 'Masuk moderasi SmeCart dulu sebelum tampil'}
                </DialogDescription>
            </ModalHead>
            <ul className="flex flex-col gap-2.5 rounded-[20px] bg-canvas p-4">
                {summary.items.map((item) => {
                    const Icon = item.ok ? Check : Minus;

                    return (
                        <li
                            key={item.label}
                            className="flex items-center gap-2.5 text-[13px] font-medium text-ink"
                        >
                            <span
                                className={cn(
                                    'flex size-5 shrink-0 items-center justify-center rounded-full',
                                    item.ok
                                        ? 'bg-[#DCFCE7] text-[#166534]'
                                        : 'bg-[#FEF3C7] text-[#92400E]',
                                )}
                            >
                                <Icon
                                    className="size-3"
                                    strokeWidth={3}
                                    aria-hidden="true"
                                />
                            </span>
                            {item.label}
                        </li>
                    );
                })}
            </ul>
            <ModalNotice icon={Info} tone="info">
                Kamu dapat notifikasi begitu{' '}
                {consignment ? 'titipan' : 'produk'} disetujui.
            </ModalNotice>
            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Lanjut edit
                    </Button>
                </DialogClose>
                <Button type="button" onClick={onPublish}>
                    <Send className="size-4" aria-hidden="true" />
                    {consignment ? 'Ajukan titipan' : 'Ajukan produk'}
                </Button>
            </DialogFooter>
        </>
    );
}
