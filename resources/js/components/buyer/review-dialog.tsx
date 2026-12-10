import { Form } from '@inertiajs/react';
import { Info, Send, Star } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { PhotoPicker } from '@/components/photo-picker';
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
    ModalCheck,
    ModalField,
    ModalGroup,
    ModalHead,
    ModalNotice,
    ModalPill,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import {
    store as storeReview,
    update as updateReview,
} from '@/routes/catalog/reviews';

const RATING_LABEL = ['', 'Buruk', 'Kurang', 'Cukup', 'Bagus', 'Sangat bagus'];

const LIKED = [
    'Kualitas bagus',
    'Pengambilan cepat',
    'Penjual ramah',
    'Harga pas',
];

const MAX_COMMENT = 1000;

const MAX_PHOTOS = 4;

export type MyReview = {
    rating: number;
    comment: string | null;
    photos?: string[];
    is_anonymous?: boolean;
};

/** SmeCart "Buyer Product Reviews · Write Review" (bottom sheet on phones). */
export function ReviewDialog({
    open,
    onOpenChange,
    product,
    review,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    product: { name: string; slug: string };
    review: MyReview | null;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[560px]">
                <ReviewBody
                    product={product}
                    review={review}
                    onDone={() => onOpenChange(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function ReviewBody({
    product,
    review,
    onDone,
}: {
    product: { name: string; slug: string };
    review: MyReview | null;
    onDone: () => void;
}) {
    const [rating, setRating] = useState(review?.rating ?? 0);
    const [hovered, setHovered] = useState(0);
    const [liked, setLiked] = useState<string[]>([]);
    const [text, setText] = useState(review?.comment ?? '');
    const [kept, setKept] = useState<string[]>(review?.photos ?? []);
    const [photos, setPhotos] = useState<File[]>([]);
    const [anonymous, setAnonymous] = useState(review?.is_anonymous ?? false);
    const shown = hovered || rating;
    const prefix = liked.length > 0 ? `${liked.join(', ')}. ` : '';
    const comment = `${prefix}${text.trim()}`.trim();

    return (
        <Form
            {...(review
                ? updateReview.form(product.slug)
                : storeReview.form(product.slug))}
            disableWhileProcessing
            options={{ preserveScroll: true }}
            transform={(data) => ({
                ...data,
                photos,
                keep_photos: kept,
                is_anonymous: anonymous ? 1 : 0,
            })}
            onSuccess={onDone}
            className="contents"
        >
            {({ processing, errors }) => (
                <>
                    <ModalHead icon={Star}>
                        <DialogTitle>
                            {review ? 'Ubah ulasan' : `Nilai ${product.name}`}
                        </DialogTitle>
                        <DialogDescription>
                            {review
                                ? product.name
                                : 'Ulasanmu membantu pembeli lain'}
                        </DialogDescription>
                    </ModalHead>

                    <div className="flex flex-col items-center gap-2">
                        <div
                            role="radiogroup"
                            aria-label="Pilih rating"
                            className="flex items-center gap-2"
                        >
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    role="radio"
                                    aria-checked={rating === star}
                                    aria-label={`${star} bintang`}
                                    onClick={() => setRating(star)}
                                    onMouseEnter={() => setHovered(star)}
                                    onMouseLeave={() => setHovered(0)}
                                    className="rounded-full p-1 outline-none focus-visible:ring-2 focus-visible:ring-brand/35"
                                >
                                    <Star
                                        aria-hidden="true"
                                        className={cn(
                                            'size-9',
                                            shown >= star
                                                ? 'fill-[#F59E0B] text-[#F59E0B]'
                                                : 'fill-line text-line',
                                        )}
                                    />
                                </button>
                            ))}
                        </div>
                        <p className="min-h-5 text-[13px] font-bold text-[#B45309]">
                            {RATING_LABEL[shown] || 'Pilih bintang'}
                        </p>
                        <InputError message={errors.rating} />
                    </div>
                    <input type="hidden" name="rating" value={rating} />

                    {!review && (
                        <ModalGroup label="Apa yang kamu suka?">
                            <div className="flex flex-wrap gap-2">
                                {LIKED.map((item) => (
                                    <ModalPill
                                        key={item}
                                        selected={liked.includes(item)}
                                        onClick={() =>
                                            setLiked((current) =>
                                                current.includes(item)
                                                    ? current.filter(
                                                          (value) =>
                                                              value !== item,
                                                      )
                                                    : [...current, item],
                                            )
                                        }
                                    >
                                        {item}
                                    </ModalPill>
                                ))}
                            </div>
                        </ModalGroup>
                    )}

                    <ModalField label="Ulasanmu" htmlFor="review-comment">
                        <textarea
                            id="review-comment"
                            data-slot="textarea"
                            value={text}
                            rows={3}
                            maxLength={MAX_COMMENT - prefix.length}
                            onChange={(event) => setText(event.target.value)}
                            placeholder="Ceritakan pengalamanmu (opsional)"
                            className="min-h-[88px] w-full resize-none rounded-[20px] border border-line bg-white px-4 py-3 text-[13px] leading-5 font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
                        />
                    </ModalField>
                    <input type="hidden" name="comment" value={comment} />
                    <InputError message={errors.comment} />
                    <InputError message={errors.review} />

                    <ModalGroup label="Foto (opsional)">
                        <PhotoPicker
                            kept={kept.map((path) => ({
                                id: path,
                                url: `/media/${path}`,
                            }))}
                            onRemoveKept={(id) =>
                                setKept((list) =>
                                    list.filter((path) => path !== id),
                                )
                            }
                            files={photos}
                            onFiles={setPhotos}
                            max={MAX_PHOTOS}
                        />
                        <InputError
                            message={
                                Object.entries(errors).find(([key]) =>
                                    key.startsWith('photos'),
                                )?.[1]
                            }
                        />
                    </ModalGroup>
                    <ModalCheck checked={anonymous} onChange={setAnonymous}>
                        Kirim sebagai anonim
                    </ModalCheck>

                    <ModalNotice icon={Info} tone="info">
                        Ulasan dimoderasi dulu sebelum tampil ke pembeli lain.
                    </ModalNotice>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">
                                Batal
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            disabled={processing || rating === 0}
                        >
                            {processing ? (
                                <Spinner className="size-4" />
                            ) : (
                                <Send className="size-4" aria-hidden="true" />
                            )}
                            {review ? 'Simpan ulasan' : 'Kirim ulasan'}
                        </Button>
                    </DialogFooter>
                </>
            )}
        </Form>
    );
}
