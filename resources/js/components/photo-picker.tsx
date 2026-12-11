import { ImagePlus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Row of 72px photo tiles with an add tile, as in the SmeCart popups. */
export function PhotoPicker({
    kept = [],
    onRemoveKept,
    files,
    onFiles,
    max = 1,
    maxMegabytes = 2,
}: {
    /** Photos already saved on the server. */
    kept?: { id: string; url: string }[];
    onRemoveKept?: (id: string) => void;
    files: File[];
    onFiles: (files: File[]) => void;
    max?: number;
    maxMegabytes?: number;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [error, setError] = useState<string | null>(null);
    const previews = useMemo(
        () => files.map((file) => URL.createObjectURL(file)),
        [files],
    );

    useEffect(
        () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
        [previews],
    );

    const room = max - kept.length - files.length;

    const add = (list: FileList | null) => {
        const picked = [...(list ?? [])];
        const valid = picked.filter(
            (file) =>
                TYPES.includes(file.type) &&
                file.size <= maxMegabytes * 1024 * 1024,
        );

        setError(
            valid.length < picked.length
                ? `Foto harus JPG, PNG, atau WebP dan maksimal ${maxMegabytes} MB.`
                : null,
        );
        onFiles([...files, ...valid.slice(0, room)]);
    };

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
                {kept.map((photo) => (
                    <Tile
                        key={photo.id}
                        src={photo.url}
                        onRemove={() => onRemoveKept?.(photo.id)}
                    />
                ))}
                {files.map((file, index) => (
                    <Tile
                        key={previews[index]}
                        src={previews[index]}
                        onRemove={() =>
                            onFiles(files.filter((item) => item !== file))
                        }
                    />
                ))}
                {room > 0 && (
                    <button
                        type="button"
                        aria-label="Tambah foto"
                        onClick={() => inputRef.current?.click()}
                        className="flex size-[72px] items-center justify-center rounded-[16px] border border-line text-subtle transition-colors outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand/35"
                    >
                        <ImagePlus className="size-5" aria-hidden="true" />
                    </button>
                )}
            </div>
            <input
                ref={inputRef}
                type="file"
                accept={TYPES.join(',')}
                multiple={max > 1}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                    add(event.target.files);
                    event.target.value = '';
                }}
            />
            {error && (
                <p role="alert" className="text-xs font-semibold text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

function Tile({ src, onRemove }: { src: string; onRemove: () => void }) {
    return (
        <span className="relative size-[72px]">
            <img
                src={src}
                alt=""
                className="size-full rounded-[16px] object-cover"
            />
            <button
                type="button"
                aria-label="Hapus foto"
                onClick={onRemove}
                className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white outline-none focus-visible:ring-brand"
            >
                <X className="size-3" aria-hidden="true" />
            </button>
        </span>
    );
}

/** Saved photos under a review or chat message; each opens full size. */
export function PhotoStrip({ photos }: { photos: string[] | undefined }) {
    if (!photos || photos.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-wrap gap-2">
            {photos.map((src) => (
                <a
                    key={src}
                    href={src}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Lihat foto ukuran penuh"
                    className="rounded-[16px] outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                    <img
                        src={src}
                        alt=""
                        loading="lazy"
                        className="size-[72px] rounded-[16px] object-cover"
                    />
                </a>
            ))}
        </div>
    );
}
