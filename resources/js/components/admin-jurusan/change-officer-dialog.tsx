import { router } from '@inertiajs/react';
import { Info, Search, UserRoundCog } from 'lucide-react';
import { useState } from 'react';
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
import { Spinner } from '@/components/ui/spinner';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import { cn } from '@/lib/utils';
import { assignPicket } from '@/routes/admin-jurusan/up-jurusan';

type Officer = {
    id: number;
    name: string;
    email: string;
    up_jurusan_id: number | null;
};

/** SmeCart "Dept POS · Change Officer". */
export function ChangeOfficerDialog({
    up,
    officers,
    open,
    onOpenChange,
}: {
    up: { id: number; name: string };
    officers: Officer[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[560px]">
                <ChangeOfficerBody
                    up={up}
                    officers={officers}
                    onDone={() => onOpenChange(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function ChangeOfficerBody({
    up,
    officers,
    onDone,
}: {
    up: { id: number; name: string };
    officers: Officer[];
    onDone: () => void;
}) {
    // Officers serving another unit cannot be picked, so they are not listed.
    const options = officers.filter(
        (officer) =>
            officer.up_jurusan_id === null || officer.up_jurusan_id === up.id,
    );
    const current = options.find((officer) => officer.up_jurusan_id === up.id);
    const [selectedId, setSelectedId] = useState(current?.id ?? null);
    const [q, setQ] = useState('');
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string>();
    const selected = options.find((officer) => officer.id === selectedId);
    const changed = selected !== undefined && selected.id !== current?.id;
    const keyword = q.trim().toLowerCase();
    const listed = options.filter((officer) =>
        `${officer.name} ${officer.email}`.toLowerCase().includes(keyword),
    );

    const assign = () => {
        if (!selected) {
            return;
        }

        router.post(
            assignPicket(up.id).url,
            { picket_id: selected.id },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: onDone,
                onError: (errors) =>
                    setError(
                        Object.values(errors)[0] ?? 'Gagal mengganti petugas.',
                    ),
            },
        );
    };

    return (
        <>
            <ModalHead icon={UserRoundCog}>
                <DialogTitle>Ganti petugas piket</DialogTitle>
                <DialogDescription>
                    Siapa yang menjalankan POS {up.name}
                </DialogDescription>
            </ModalHead>

            <div className="relative">
                <Search
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                    aria-hidden="true"
                />
                <input
                    type="search"
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    placeholder="Cari nama atau email petugas"
                    aria-label="Cari petugas"
                    className="h-11 w-full rounded-full border border-line bg-white pr-4 pl-10 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
                />
            </div>

            <div
                role="radiogroup"
                aria-label="Petugas piket"
                className="flex max-h-72 flex-col gap-2 overflow-y-auto"
            >
                {listed.map((officer) => {
                    const active = officer.id === selectedId;
                    const tone = avatarTone(officer.id);

                    return (
                        <button
                            key={officer.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                                setSelectedId(officer.id);
                                setError(undefined);
                            }}
                            className={cn(
                                'flex items-center gap-3 rounded-[20px] px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/35',
                                active
                                    ? 'bg-brand-soft'
                                    : 'bg-white hover:bg-canvas',
                            )}
                        >
                            <span
                                className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-extrabold"
                                style={{
                                    backgroundColor: tone.background,
                                    color: tone.color,
                                }}
                                aria-hidden="true"
                            >
                                {initialsOf(officer.name)}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-bold text-ink">
                                    {officer.name}
                                </span>
                                <span className="block truncate text-[11px] font-medium text-subtle">
                                    {officer.email}
                                </span>
                            </span>
                            <span
                                className={cn(
                                    'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold',
                                    officer.id === current?.id
                                        ? 'bg-[#DCFCE7] text-[#166534]'
                                        : 'bg-canvas text-subtle',
                                )}
                            >
                                {officer.id === current?.id
                                    ? 'Bertugas'
                                    : 'Tersedia'}
                            </span>
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'flex size-[18px] shrink-0 items-center justify-center rounded-full',
                                    active
                                        ? 'bg-brand'
                                        : 'border border-line bg-white',
                                )}
                            >
                                {active && (
                                    <span className="size-2 rounded-full bg-white" />
                                )}
                            </span>
                        </button>
                    );
                })}
                {listed.length === 0 && (
                    <p className="rounded-[20px] bg-canvas px-4 py-6 text-center text-xs font-medium text-subtle">
                        {options.length === 0
                            ? 'Belum ada akun petugas piket yang tersedia.'
                            : 'Petugas tidak ditemukan.'}
                    </p>
                )}
            </div>

            {changed && current && (
                <ModalNotice icon={Info} tone="info">
                    {selected.name} langsung mendapat akses POS, dan akses{' '}
                    {current.name} dicabut.
                </ModalNotice>
            )}
            {error && (
                <p role="alert" className="text-xs font-semibold text-danger">
                    {error}
                </p>
            )}

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    onClick={assign}
                    disabled={!changed || processing}
                >
                    {processing ? (
                        <Spinner className="size-4" />
                    ) : (
                        <UserRoundCog className="size-4" aria-hidden="true" />
                    )}
                    Tugaskan petugas
                </Button>
            </DialogFooter>
        </>
    );
}
