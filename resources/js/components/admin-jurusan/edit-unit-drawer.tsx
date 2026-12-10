import { router } from '@inertiajs/react';
import { Check, MapPin, Store, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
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
    ModalToggle,
    modalInputClass,
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { update } from '@/routes/admin-jurusan/unit';

export type EditableUnit = {
    name: string;
    description: string | null;
    category: string | null;
    location: string | null;
    photo: string | null;
    allows_pre_orders: boolean;
    accepts_consignment: boolean;
};

const CATEGORIES = [
    'Makanan & minuman',
    'Fashion & kerajinan',
    'Alat tulis & cetak',
    'Elektronik & servis',
    'Jasa',
];

/** SmeCart "Dept POS · Edit Unit". */
export function EditUnitDrawer({
    unit,
    children,
}: {
    unit: EditableUnit;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent variant="drawer">
                <EditUnitBody unit={unit} onDone={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

function EditUnitBody({
    unit,
    onDone,
}: {
    unit: EditableUnit;
    onDone: () => void;
}) {
    const fileRef = useRef<HTMLInputElement>(null);
    const [form, setForm] = useState({
        name: unit.name,
        category: unit.category ?? '',
        location: unit.location ?? '',
        description: unit.description ?? '',
        allows_pre_orders: unit.allows_pre_orders,
        accepts_consignment: unit.accepts_consignment,
    });
    const [photo, setPhoto] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const preview = useMemo(
        () => (photo ? URL.createObjectURL(photo) : null),
        [photo],
    );

    useEffect(
        () => () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        },
        [preview],
    );

    const set = (values: Partial<typeof form>) =>
        setForm((current) => ({ ...current, ...values }));

    const pick = async (file: File | undefined) => {
        if (!file) {
            return;
        }

        setErrors((current) => ({ ...current, photo: '' }));

        if (file.size > 2 * 1024 * 1024) {
            setErrors((current) => ({ ...current, photo: 'Maksimal 2 MB.' }));

            return;
        }

        try {
            const image = await createImageBitmap(file);

            if (image.width < 256 || image.height < 256) {
                throw new Error();
            }

            setPhoto(file);
        } catch {
            setErrors((current) => ({
                ...current,
                photo: 'Pakai gambar minimal 256 × 256 piksel.',
            }));
        }
    };

    const submit = () =>
        router.post(
            update().url,
            {
                ...form,
                // Laravel reads these from a multipart form.
                allows_pre_orders: form.allows_pre_orders ? 1 : 0,
                accepts_consignment: form.accepts_consignment ? 1 : 0,
                ...(photo ? { photo } : {}),
            },
            {
                preserveScroll: true,
                forceFormData: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onDone,
                onError: setErrors,
            },
        );

    const image = preview ?? unit.photo;

    return (
        <>
            <ModalHead icon={Store}>
                <DialogTitle>Ubah unit produksi</DialogTitle>
                <DialogDescription>
                    {unit.name} · terlihat pembeli di SmeCart
                </DialogDescription>
            </ModalHead>

            <div className="flex items-center gap-3.5">
                {image ? (
                    <img
                        src={image}
                        alt=""
                        className="size-16 shrink-0 rounded-[20px] object-cover"
                    />
                ) : (
                    <span className="grid size-16 shrink-0 place-items-center rounded-[20px] bg-brand-soft text-brand">
                        <Store className="size-[26px]" aria-hidden="true" />
                    </span>
                )}
                <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-ink">Foto unit</p>
                    <p className="text-[11px] font-medium text-subtle">
                        Persegi, minimal 256 px
                    </p>
                    <InputError message={errors.photo} />
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileRef.current?.click()}
                >
                    <Upload className="size-4" aria-hidden="true" />
                    Ganti
                </Button>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={(event) => {
                        void pick(event.target.files?.[0]);
                        event.target.value = '';
                    }}
                />
            </div>

            <ModalField label="Nama unit" htmlFor="unit-name">
                <input
                    id="unit-name"
                    value={form.name}
                    maxLength={255}
                    onChange={(event) => set({ name: event.target.value })}
                    className={modalInputClass}
                />
                <InputError message={errors.name} />
            </ModalField>

            <div className="grid gap-3 sm:grid-cols-2">
                <ModalField label="Kategori" htmlFor="unit-category">
                    <input
                        id="unit-category"
                        list="unit-categories"
                        value={form.category}
                        maxLength={60}
                        onChange={(event) =>
                            set({ category: event.target.value })
                        }
                        placeholder="Makanan & minuman"
                        className={modalInputClass}
                    />
                    <datalist id="unit-categories">
                        {CATEGORIES.map((item) => (
                            <option key={item} value={item} />
                        ))}
                    </datalist>
                    <InputError message={errors.category} />
                </ModalField>
                <ModalField label="Lokasi" htmlFor="unit-location">
                    <div className="relative">
                        <MapPin
                            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                            aria-hidden="true"
                        />
                        <input
                            id="unit-location"
                            value={form.location}
                            maxLength={120}
                            onChange={(event) =>
                                set({ location: event.target.value })
                            }
                            placeholder="Ruang 104, Gedung B"
                            className={cn(modalInputClass, 'pl-10')}
                        />
                    </div>
                    <InputError message={errors.location} />
                </ModalField>
            </div>

            <ModalField label="Deskripsi" htmlFor="unit-description">
                <textarea
                    id="unit-description"
                    rows={3}
                    value={form.description}
                    maxLength={1000}
                    onChange={(event) =>
                        set({ description: event.target.value })
                    }
                    placeholder="Camilan, nasi kotak, dan minuman buatan siswa."
                    className={modalTextareaClass}
                />
                <InputError message={errors.description} />
            </ModalField>

            <div className="rounded-[20px] bg-canvas px-4 py-2.5">
                <ModalToggle
                    title="Terima pre-order"
                    description="Pembeli pesan sebelum istirahat, diambil nanti"
                    checked={form.allows_pre_orders}
                    onChange={(value) => set({ allows_pre_orders: value })}
                />
                <ModalToggle
                    title="Terima titipan"
                    description="Penjual lain bisa menitipkan barang di sini"
                    checked={form.accepts_consignment}
                    onChange={(value) => set({ accepts_consignment: value })}
                />
            </div>

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    onClick={submit}
                    disabled={saving || form.name.trim() === ''}
                >
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Check className="size-4" aria-hidden="true" />
                    )}
                    Simpan perubahan
                </Button>
            </DialogFooter>
        </>
    );
}
