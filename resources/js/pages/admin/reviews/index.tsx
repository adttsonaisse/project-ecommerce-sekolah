import { Form, Head, Link } from '@inertiajs/react';
import {
    CheckCircle2,
    MessageSquareWarning,
    Star,
    XCircle,
    Trash2,
} from 'lucide-react';
import { PhotoStrip } from '@/components/photo-picker';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { reject as rejectReview } from '@/routes/admin/reviews';

type PendingReview = {
    id: number;
    rating: number;
    comment: string | null;
    photos?: string[];
    is_anonymous?: boolean;
    submitted_at: string;
    buyer: {
        id: number;
        name: string;
        email: string;
        points_after_reject: number;
    };
    product: {
        name: string;
        slug: string;
    };
};

type AdminReviewModerationProps = {
    warningRule: { points: number; days: number };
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
    warningRule,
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
                                <div className="flex flex-col gap-3 border-b border-line/60 bg-canvas p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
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
                                                                ? 'fill-[#D97706] text-[#D97706]'
                                                                : 'text-line'
                                                        }`}
                                                        aria-hidden="true"
                                                    />
                                                ))}
                                            </span>
                                        </div>
                                        <h2 className="font-heading text-lg font-extrabold text-ink">
                                            {review.product.name}
                                        </h2>
                                        <p className="text-xs text-subtle">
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
                                        <p className="text-sm leading-6 text-ink/85">
                                            “{review.comment}”
                                        </p>
                                    ) : (
                                        <p className="text-sm text-subtle italic">
                                            Pembeli memberi rating tanpa
                                            komentar tertulis.
                                        </p>
                                    )}
                                    <PhotoStrip photos={review.photos} />
                                    {review.is_anonymous && (
                                        <p className="text-xs font-semibold text-subtle">
                                            Ditampilkan sebagai pembeli anonim.
                                        </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[16px] bg-canvas px-3.5 py-2.5 text-xs text-subtle">
                                        <span className="font-semibold text-ink">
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
                                                    className="w-full rounded-full bg-[#16A34A] text-white hover:opacity-88 sm:w-auto"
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

                                        <ReasonFormDialog
                                            trigger={
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="w-full rounded-full border-danger/35 bg-canvas text-[#B91C1C] hover:bg-danger/10 sm:w-auto"
                                                >
                                                    <XCircle
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                    Tolak
                                                </Button>
                                            }
                                            form={rejectReview.form(review.id)}
                                            field="reason"
                                            icon={Trash2}
                                            title="Tolak ulasan ini?"
                                            description={`${review.buyer.name} · ulasan untuk ${review.product.name}`}
                                            before={
                                                <figure className="flex flex-col gap-1.5 rounded-[20px] bg-canvas px-4 py-3">
                                                    <span
                                                        className="text-xs font-bold text-[#B45309]"
                                                        aria-label={`Rating ${review.rating} dari 5`}
                                                    >
                                                        {'★'.repeat(
                                                            review.rating,
                                                        )}
                                                        <span className="text-line">
                                                            {'★'.repeat(
                                                                5 -
                                                                    review.rating,
                                                            )}
                                                        </span>
                                                    </span>
                                                    <blockquote className="text-xs leading-5 font-medium text-ink">
                                                        {review.comment
                                                            ? `“${review.comment}”`
                                                            : 'Tanpa komentar'}
                                                    </blockquote>
                                                </figure>
                                            }
                                            reasonLabel="Alasan"
                                            reasons={[
                                                'Kata-kata kasar atau menyinggung',
                                                'Data pribadi atau kontak',
                                                'Spam atau promosi',
                                            ]}
                                            messageLabel="Pesan untuk pemberi ulasan"
                                            messagePlaceholder="Jelaskan kenapa ulasannya ditolak"
                                            notice={`Poin pelanggaran ${review.buyer.name} jadi ${review.buyer.points_after_reject} dari ${warningRule.points} dalam ${warningRule.days} hari.${review.buyer.points_after_reject >= warningRule.points ? ' Sistem mengirim peringatan resmi kalau belum ada di periode ini.' : ''} Alasan ini dikirim ke pembeli.`}
                                            submitIcon={Trash2}
                                            submitLabel="Tolak ulasan"
                                        />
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
