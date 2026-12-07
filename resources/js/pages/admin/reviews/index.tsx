import { Form, Head, Link } from '@inertiajs/react';
import {
    CheckCircle2,
    MessageSquareWarning,
    Star,
    XCircle,
} from 'lucide-react';
import InputError from '@/components/input-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';

type PendingReview = {
    id: number;
    rating: number;
    comment: string | null;
    submitted_at: string;
    buyer: {
        id: number;
        name: string;
        email: string;
    };
    product: {
        name: string;
        slug: string;
    };
};

type AdminReviewModerationProps = {
    reviews: {
        data: PendingReview[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from?: number | null;
        to?: number | null;
        total: number;
    };
};

export default function AdminReviewModeration({
    reviews,
}: AdminReviewModerationProps) {
    return (
        <>
            <Head title="Moderasi Ulasan" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Moderasi Ulasan"
                    badge={
                        <WorkspaceStatusBadge
                            tone={reviews.total > 0 ? 'warning' : 'success'}
                            label={`${reviews.total} menunggu`}
                        />
                    }
                    description="Periksa ulasan dan penilaian pembeli sebelum ditayangkan di halaman produk."
                />

                {reviews.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={MessageSquareWarning}
                        title="Tidak ada ulasan menunggu moderasi"
                        description="Seluruh ulasan pembeli sudah selesai ditinjau."
                    />
                ) : (
                    <div className="grid grid-cols-1 gap-4">
                        {reviews.data.map((review) => (
                            <WorkspaceSection key={review.id} noPadding>
                                <div className="flex flex-col gap-3 border-b border-[#d2d2d7]/60 bg-white p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                                    <div className="min-w-0 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <WorkspaceStatusBadge
                                                status="pending"
                                                label="Menunggu Review"
                                            />
                                            <span
                                                aria-label={`Rating ${review.rating} dari 5 bintang`}
                                                className="inline-flex items-center gap-0.5"
                                            >
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <Star
                                                        key={star}
                                                        className={`size-4 ${
                                                            review.rating >=
                                                            star
                                                                ? 'fill-[#ff9500] text-[#ff9500]'
                                                                : 'text-[#d2d2d7]'
                                                        }`}
                                                        aria-hidden="true"
                                                    />
                                                ))}
                                            </span>
                                        </div>
                                        <h2 className="font-heading text-lg font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                                            {review.product.name}
                                        </h2>
                                        <p className="text-xs text-[#6e6e73]">
                                            Dikirim: {review.submitted_at}
                                        </p>
                                    </div>

                                    <Button
                                        asChild
                                        size="sm"
                                        variant="pill"
                                        className="w-fit shrink-0"
                                    >
                                        <Link
                                            href={`/catalog/${review.product.slug}`}
                                        >
                                            Lihat Produk
                                        </Link>
                                    </Button>
                                </div>

                                <div className="space-y-4 p-4 sm:p-5">
                                    {review.comment ? (
                                        <p className="text-sm leading-6 text-[#1d1d1f]/85">
                                            “{review.comment}”
                                        </p>
                                    ) : (
                                        <p className="text-sm text-[#6e6e73] italic">
                                            Pembeli memberi rating tanpa
                                            komentar tertulis.
                                        </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[8px] bg-white px-3.5 py-2.5 text-xs text-[#6e6e73]">
                                        <span className="font-semibold text-[#1d1d1f]">
                                            {review.buyer.name}
                                        </span>
                                        <span>{review.buyer.email}</span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
                                        <Form
                                            action={`/admin/reviews/${review.id}/approve`}
                                            method="post"
                                            disableWhileProcessing
                                            className="w-full sm:w-auto"
                                        >
                                            {({ processing }) => (
                                                <Button
                                                    type="submit"
                                                    className="w-full rounded-[980px] bg-[#34c759] text-white hover:opacity-88 sm:w-auto"
                                                    disabled={processing}
                                                >
                                                    {processing ? (
                                                        <Spinner />
                                                    ) : (
                                                        <CheckCircle2
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    Setujui
                                                </Button>
                                            )}
                                        </Form>

                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="w-full rounded-[980px] border-[#ff3b30]/35 bg-white text-[#c92a22] hover:bg-[#ff3b30]/10 sm:w-auto"
                                                >
                                                    <XCircle
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                    Tolak
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent className="rounded-[12px]">
                                                <Form
                                                    action={`/admin/reviews/${review.id}/reject`}
                                                    method="post"
                                                    disableWhileProcessing
                                                    className="space-y-4"
                                                >
                                                    {({
                                                        processing,
                                                        errors,
                                                    }) => (
                                                        <>
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>
                                                                    Tolak
                                                                    ulasan?
                                                                </AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    Ulasan tidak
                                                                    akan tampil
                                                                    di halaman
                                                                    produk dan
                                                                    pembeli
                                                                    menerima
                                                                    notifikasi
                                                                    beserta
                                                                    alasan ini.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>

                                                            <div className="space-y-1.5">
                                                                <Label
                                                                    htmlFor={`reject-review-${review.id}`}
                                                                >
                                                                    Alasan
                                                                    penolakan
                                                                </Label>
                                                                <Textarea
                                                                    id={`reject-review-${review.id}`}
                                                                    name="reason"
                                                                    rows={4}
                                                                    required
                                                                    placeholder="Tuliskan alasan penolakan ulasan..."
                                                                    aria-invalid={Boolean(
                                                                        errors.reason,
                                                                    )}
                                                                />
                                                                <InputError
                                                                    message={
                                                                        errors.reason
                                                                    }
                                                                />
                                                            </div>

                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                    >
                                                                        Batal
                                                                    </Button>
                                                                </AlertDialogCancel>
                                                                <Button
                                                                    type="submit"
                                                                    variant="destructive"
                                                                    disabled={
                                                                        processing
                                                                    }
                                                                >
                                                                    {processing && (
                                                                        <Spinner />
                                                                    )}
                                                                    Tolak Ulasan
                                                                </Button>
                                                            </AlertDialogFooter>
                                                        </>
                                                    )}
                                                </Form>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>
                            </WorkspaceSection>
                        ))}
                    </div>
                )}

                <WorkspacePagination
                    links={reviews.links}
                    prevUrl={reviews.prev_page_url}
                    nextUrl={reviews.next_page_url}
                    currentPage={reviews.current_page}
                    lastPage={reviews.last_page}
                    from={reviews.from}
                    to={reviews.to}
                    total={reviews.total}
                    itemLabel="ulasan"
                />
            </WorkspacePage>
        </>
    );
}

AdminReviewModeration.layout = {
    breadcrumbs: [
        {
            title: 'Moderasi Ulasan',
            href: '/admin/reviews',
        },
    ],
};
