import { router } from '@inertiajs/react';
import {
    Camera,
    CaseSensitive,
    Check,
    Image as ImageIcon,
    Trash2,
    Upload,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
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
import { ModalHead } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { initialsOf } from '@/lib/avatar-tone';
import { cn } from '@/lib/utils';
import { destroy, update } from '@/routes/avatar';

/** Size of the round preview; the crop is measured in these pixels. */
const FRAME = 140;

/** Size of the saved square photo. */
const OUTPUT = 512;

const MAX_ZOOM = 3;

type Picked = { image: HTMLImageElement; url: string };

/** SmeCart "Change Photo" / "Change Logo" (bottom sheet on phones). */
export function ChangePhotoDialog({
    name,
    current,
    kind = 'photo',
    subtitle,
    children,
}: {
    name: string;
    current: string | null | undefined;
    kind?: 'photo' | 'logo';
    subtitle: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <PhotoBody
                    name={name}
                    current={current ?? null}
                    kind={kind}
                    subtitle={subtitle}
                    onDone={() => setOpen(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function PhotoBody({
    name,
    current,
    kind,
    subtitle,
    onDone,
}: {
    name: string;
    current: string | null;
    kind: 'photo' | 'logo';
    subtitle: string;
    onDone: () => void;
}) {
    const isLogo = kind === 'logo';
    const word = isLogo ? 'logo' : 'foto';
    const inputRef = useRef<HTMLInputElement>(null);
    const dragRef = useRef<{ x: number; y: number } | null>(null);
    const [picked, setPicked] = useState<Picked | null>(null);
    const [initials, setInitials] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    useEffect(() => {
        const url = picked?.url;

        return () => {
            if (url) {
                URL.revokeObjectURL(url);
            }
        };
    }, [picked]);

    // The photo always covers the circle, so it can only move until its edge.
    const scaleFor = (image: HTMLImageElement, value: number) =>
        (FRAME / Math.min(image.naturalWidth, image.naturalHeight)) * value;

    const clamp = (
        image: HTMLImageElement,
        value: number,
        next: { x: number; y: number },
    ) => {
        const scale = scaleFor(image, value);
        const maxX = (image.naturalWidth * scale - FRAME) / 2;
        const maxY = (image.naturalHeight * scale - FRAME) / 2;

        return {
            x: Math.min(maxX, Math.max(-maxX, next.x)),
            y: Math.min(maxY, Math.max(-maxY, next.y)),
        };
    };

    const pick = (file: File | undefined) => {
        if (!file) {
            return;
        }

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            setError('Pilih gambar JPG, PNG, atau WebP.');

            return;
        }

        const url = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            setPicked({ image, url });
            setInitials(false);
            setZoom(1);
            setOffset({ x: 0, y: 0 });
            setError(undefined);
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            setError('Gambar ini tidak bisa dibuka.');
        };
        image.src = url;
    };

    const changeZoom = (value: number) => {
        setZoom(value);

        if (picked) {
            setOffset((last) => clamp(picked.image, value, last));
        }
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current || !picked) {
            return;
        }

        const dx = event.clientX - dragRef.current.x;
        const dy = event.clientY - dragRef.current.y;

        dragRef.current = { x: event.clientX, y: event.clientY };
        setOffset((last) =>
            clamp(picked.image, zoom, { x: last.x + dx, y: last.y + dy }),
        );
    };

    const crop = (image: HTMLImageElement): Promise<File | null> => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        canvas.width = OUTPUT;
        canvas.height = OUTPUT;

        if (!context) {
            return Promise.resolve(null);
        }

        const ratio = OUTPUT / FRAME;
        const scale = scaleFor(image, zoom) * ratio;
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;

        // Transparent PNG logos get a white background instead of black.
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, OUTPUT, OUTPUT);
        context.drawImage(
            image,
            (OUTPUT - width) / 2 + offset.x * ratio,
            (OUTPUT - height) / 2 + offset.y * ratio,
            width,
            height,
        );

        return new Promise((resolve) => {
            canvas.toBlob(
                (blob) =>
                    resolve(
                        blob
                            ? new File([blob], 'photo.jpg', {
                                  type: 'image/jpeg',
                              })
                            : null,
                    ),
                'image/jpeg',
                0.9,
            );
        });
    };

    const options = {
        preserveScroll: true,
        preserveState: true,
        onFinish: () => setSaving(false),
        onSuccess: onDone,
        onError: (errors: Record<string, string>) =>
            setError(
                Object.values(errors)[0] ?? 'Foto gagal disimpan. Coba lagi.',
            ),
    };

    const save = async () => {
        setSaving(true);

        if (initials) {
            router.delete(destroy().url, options);

            return;
        }

        const file = picked ? await crop(picked.image) : null;

        if (!file) {
            setSaving(false);
            setError('Gambar ini tidak bisa diproses. Coba gambar lain.');

            return;
        }

        router.post(
            update().url,
            { photo: file },
            { ...options, forceFormData: true },
        );
    };

    const shown = initials ? null : (picked?.url ?? current);
    const scale = picked ? scaleFor(picked.image, zoom) : 1;

    return (
        <>
            <ModalHead icon={isLogo ? ImageIcon : Camera}>
                <DialogTitle>
                    {isLogo ? 'Ganti logo toko' : 'Ganti foto profil'}
                </DialogTitle>
                <DialogDescription>{subtitle}</DialogDescription>
            </ModalHead>

            <div className="flex flex-col items-center gap-3 py-2">
                <div
                    className={cn(
                        'relative size-[140px] touch-none overflow-hidden rounded-full border-[3px] border-brand bg-canvas select-none',
                        picked &&
                            !initials &&
                            'cursor-grab active:cursor-grabbing',
                    )}
                    onPointerDown={(event) => {
                        event.currentTarget.setPointerCapture(event.pointerId);
                        dragRef.current = {
                            x: event.clientX,
                            y: event.clientY,
                        };
                    }}
                    onPointerMove={onPointerMove}
                    onPointerUp={() => (dragRef.current = null)}
                    onPointerCancel={() => (dragRef.current = null)}
                >
                    {picked && !initials ? (
                        <img
                            src={picked.url}
                            alt="Pratinjau"
                            draggable={false}
                            className="absolute top-1/2 left-1/2 max-w-none"
                            style={{
                                width: picked.image.naturalWidth * scale,
                                height: picked.image.naturalHeight * scale,
                                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                            }}
                        />
                    ) : shown ? (
                        <img
                            src={shown}
                            alt={`${isLogo ? 'Logo' : 'Foto'} saat ini`}
                            className="size-full object-cover"
                        />
                    ) : (
                        <span
                            className={cn(
                                'flex size-full items-center justify-center font-heading text-[44px] font-extrabold',
                                isLogo
                                    ? 'bg-brand-soft text-brand'
                                    : 'bg-[#FDE68A] text-[#92400E]',
                            )}
                        >
                            {initialsOf(name)}
                        </span>
                    )}
                </div>
                <div className="flex w-[260px] items-center gap-2.5 text-subtle">
                    <ZoomOut className="size-4 shrink-0" aria-hidden="true" />
                    <input
                        type="range"
                        aria-label="Perbesar"
                        min={1}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={zoom}
                        disabled={!picked || initials}
                        onChange={(event) =>
                            changeZoom(Number(event.target.value))
                        }
                        className="h-1.5 min-w-0 flex-1 accent-brand disabled:opacity-50"
                    />
                    <ZoomIn className="size-4 shrink-0" aria-hidden="true" />
                </div>
            </div>

            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                    pick(event.target.files?.[0]);
                    event.target.value = '';
                }}
            />
            <div className="grid grid-cols-2 gap-2">
                <SourceButton
                    icon={Upload}
                    selected={!initials}
                    title={isLogo ? 'Unggah gambar' : 'Unggah foto'}
                    description="JPG atau PNG"
                    onClick={() => inputRef.current?.click()}
                />
                <SourceButton
                    icon={CaseSensitive}
                    selected={initials}
                    title="Pakai inisial"
                    description={`${initialsOf(name)} ${isLogo ? 'warna ungu' : 'warna kuning'}`}
                    onClick={() => setInitials(true)}
                />
            </div>
            <InputError message={error} />

            <DialogFooter>
                {current && (
                    <button
                        type="button"
                        onClick={() => setInitials(true)}
                        className="mr-auto inline-flex items-center gap-1.5 rounded-full !px-0 text-[13px] font-bold text-danger outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35 max-sm:!flex-none"
                    >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Hapus
                    </button>
                )}
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    onClick={save}
                    disabled={
                        saving ||
                        (initials ? current === null : picked === null)
                    }
                >
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Check className="size-4" aria-hidden="true" />
                    )}
                    Simpan {word}
                </Button>
            </DialogFooter>
        </>
    );
}

function SourceButton({
    icon: Icon,
    selected,
    title,
    description,
    onClick,
}: {
    icon: typeof Upload;
    selected: boolean;
    title: string;
    description: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            onClick={onClick}
            className={cn(
                'flex min-w-0 items-center gap-2.5 rounded-[18px] border px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/35',
                selected
                    ? 'border-brand bg-brand-soft'
                    : 'border-line bg-white hover:bg-canvas',
            )}
        >
            <Icon
                aria-hidden="true"
                className={cn(
                    'size-[18px] shrink-0',
                    selected ? 'text-brand' : 'text-subtle',
                )}
            />
            <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span
                    className={cn(
                        'text-[13px] leading-5 font-bold',
                        selected ? 'text-brand' : 'text-ink',
                    )}
                >
                    {title}
                </span>
                <span className="text-[11px] leading-4 font-medium text-subtle">
                    {description}
                </span>
            </span>
        </button>
    );
}
