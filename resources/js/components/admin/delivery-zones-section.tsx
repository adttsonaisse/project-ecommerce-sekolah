import { router } from '@inertiajs/react';
import { Clock3, MapPinPlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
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
    ModalChoice,
    ModalChoices,
    ModalField,
    ModalHead,
    ModalSwitch,
    ModalToggle,
    modalInputClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { WorkspaceSection } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
    destroy,
    store,
    toggle,
    update,
} from '@/routes/admin/settings/delivery-zones';

export type DeliveryZone = {
    id: string;
    name: string;
    covers: string | null;
    fee: number;
    eta: string | null;
    breaks_only: boolean;
    tiered: boolean;
    active: boolean;
};

/** SmeCart "SA Delivery Fees": the zones table. */
export function DeliveryZonesSection({ zones }: { zones: DeliveryZone[] }) {
    return (
        <WorkspaceSection
            title="Zona Antar"
            description={
                zones.length === 0
                    ? 'Belum ada zona. Semua pesanan antar memakai aturan biaya di bawah.'
                    : 'Pembeli memilih satu zona aktif saat checkout, dan biayanya menggantikan tarif dasar di bawah.'
            }
            headerAction={
                <ZoneDialog>
                    <Button type="button" size="sm" className="rounded-full">
                        <MapPinPlus className="size-4" aria-hidden="true" />
                        Tambah Zona
                    </Button>
                </ZoneDialog>
            }
        >
            {zones.length > 0 && (
                <ul className="space-y-2.5">
                    {zones.map((zone) => (
                        <li
                            key={zone.id}
                            className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-[16px] bg-canvas p-3.5"
                        >
                            <div
                                className={cn(
                                    'min-w-0 flex-1 basis-48',
                                    !zone.active && 'opacity-50',
                                )}
                            >
                                <p className="text-sm font-bold break-words text-ink">
                                    {zone.name}
                                </p>
                                {zone.covers && (
                                    <p className="text-xs break-words text-subtle">
                                        {zone.covers}
                                    </p>
                                )}
                                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-subtle">
                                    <Clock3
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    {[
                                        zone.eta,
                                        zone.breaks_only
                                            ? 'Saat istirahat'
                                            : 'Sepanjang jam sekolah',
                                        zone.tiered && 'Ikut aturan belanja',
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </div>
                            <p className="text-sm font-extrabold text-ink tabular-nums">
                                {zone.fee > 0
                                    ? formatRupiah(zone.fee)
                                    : 'Gratis'}
                            </p>
                            <div className="flex items-center gap-1.5">
                                <ModalSwitch
                                    checked={zone.active}
                                    label={`Aktifkan zona ${zone.name}`}
                                    onChange={(active) =>
                                        router.patch(
                                            toggle(zone.id).url,
                                            { active },
                                            { preserveScroll: true },
                                        )
                                    }
                                />
                                <ZoneDialog zone={zone}>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        aria-label={`Ubah zona ${zone.name}`}
                                    >
                                        <Pencil
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </ZoneDialog>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </WorkspaceSection>
    );
}

/** SmeCart "SA Delivery Fees · Add Zone". */
function ZoneDialog({
    zone,
    children,
}: {
    zone?: DeliveryZone;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[560px]">
                <ZoneForm zone={zone} onDone={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

function ZoneForm({
    zone,
    onDone,
}: {
    zone?: DeliveryZone;
    onDone: () => void;
}) {
    const [name, setName] = useState(zone?.name ?? '');
    const [covers, setCovers] = useState(zone?.covers ?? '');
    const [fee, setFee] = useState(zone ? String(zone.fee) : '');
    const [eta, setEta] = useState(zone?.eta ?? '');
    const [breaksOnly, setBreaksOnly] = useState(zone?.breaks_only ?? false);
    const [tiered, setTiered] = useState(zone?.tiered ?? true);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const visit = {
        preserveScroll: true,
        onStart: () => setSaving(true),
        onFinish: () => setSaving(false),
        onSuccess: onDone,
        onError: setErrors,
    };

    const submit = () => {
        const data = {
            name: name.trim(),
            covers: covers.trim() || null,
            fee,
            eta: eta.trim() || null,
            breaks_only: breaksOnly,
            tiered,
        };

        if (zone) {
            router.put(update(zone.id).url, data, visit);
        } else {
            router.post(store().url, data, visit);
        }
    };

    return (
        <form
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <ModalHead icon={MapPinPlus}>
                <DialogTitle>
                    {zone ? 'Ubah zona antar' : 'Tambah zona antar'}
                </DialogTitle>
                <DialogDescription>
                    Tempat yang bisa dipilih pembeli untuk pengantaran
                </DialogDescription>
            </ModalHead>

            <ModalField label="Nama zona" htmlFor="zone-name">
                <input
                    id="zone-name"
                    value={name}
                    maxLength={50}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Gedung B"
                    className={modalInputClass}
                />
                <InputError message={errors.name} />
            </ModalField>

            <ModalField label="Mencakup" htmlFor="zone-covers">
                <input
                    id="zone-covers"
                    value={covers}
                    maxLength={160}
                    onChange={(event) => setCovers(event.target.value)}
                    placeholder="Kelas XI dan XII, lab komputer, ruang guru"
                    className={modalInputClass}
                />
                <InputError message={errors.covers} />
            </ModalField>

            <div className="grid gap-5 sm:grid-cols-2">
                <ModalField label="Biaya dasar (Rp)" htmlFor="zone-fee">
                    <input
                        id="zone-fee"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={500}
                        value={fee}
                        onChange={(event) => setFee(event.target.value)}
                        placeholder="2000"
                        className={modalInputClass}
                    />
                    <InputError message={errors.fee} />
                </ModalField>
                <ModalField label="Perkiraan waktu" htmlFor="zone-eta">
                    <input
                        id="zone-eta"
                        value={eta}
                        maxLength={30}
                        onChange={(event) => setEta(event.target.value)}
                        placeholder="10–15 menit"
                        className={modalInputClass}
                    />
                    <InputError message={errors.eta} />
                </ModalField>
            </div>

            <ModalChoices label="Waktu antar" columns={2}>
                <ModalChoice
                    name="zone-hours"
                    value="all"
                    checked={!breaksOnly}
                    onChange={() => setBreaksOnly(false)}
                    title="Sepanjang jam sekolah"
                />
                <ModalChoice
                    name="zone-hours"
                    value="breaks"
                    checked={breaksOnly}
                    onChange={() => setBreaksOnly(true)}
                    title="Hanya saat istirahat"
                />
            </ModalChoices>

            <ModalToggle
                title="Ikut aturan biaya belanja"
                description="Pembeli membayar lebih murah kalau belanjanya mencapai aturan yang ada"
                checked={tiered}
                onChange={setTiered}
            />

            <DialogFooter>
                {zone && (
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={saving}
                        onClick={() =>
                            router.delete(destroy(zone.id).url, visit)
                        }
                        className="mr-auto text-[#B91C1C] hover:bg-danger/10 hover:text-[#B91C1C]"
                    >
                        <Trash2 className="size-4" aria-hidden="true" />
                        Hapus
                    </Button>
                )}
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="submit"
                    disabled={saving || name.trim() === '' || fee === ''}
                >
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <MapPinPlus className="size-4" aria-hidden="true" />
                    )}
                    {zone ? 'Simpan' : 'Tambah zona'}
                </Button>
            </DialogFooter>
        </form>
    );
}
