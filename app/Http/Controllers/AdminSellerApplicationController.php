<?php

namespace App\Http\Controllers;

use App\Enums\SanctionStatus;
use App\Enums\SanctionType;
use App\Enums\UserRole;
use App\Models\SellerApplication;
use App\Models\User;
use App\Support\ActorLifecycle;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSellerApplicationController extends Controller
{
    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'tab' => ['nullable', 'in:new,documents'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $tab = $validated['tab'] ?? 'new';
        $activeOrderStatuses = ActorLifecycle::activeOrderStatuses();
        $activeOrderItemStatuses = ActorLifecycle::activeOrderItemStatuses();
        $checkoutBlockingSanctions = [
            SanctionType::CheckoutBan->value,
            SanctionType::PermanentBan->value,
        ];

        $applications = SellerApplication::query()
            ->with([
                'user' => fn ($query) => $query
                    ->select(['id', 'name', 'email', 'role'])
                    ->withExists([
                        'orders as has_active_orders' => fn ($orderQuery) => $orderQuery->where(function ($q) use ($activeOrderStatuses, $activeOrderItemStatuses): void {
                            $q->whereIn('status', $activeOrderStatuses)
                                ->orWhereHas('items', fn ($items) => $items->whereIn('status', $activeOrderItemStatuses));
                        }),
                        'sanctions as has_active_sanction' => fn ($sanctionQuery) => $sanctionQuery
                            ->whereIn('type', $checkoutBlockingSanctions)
                            ->where('status', SanctionStatus::Active->value)
                            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
                            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now())),
                    ]),
            ])
            ->where('status', SellerApplication::PENDING)
            ->when(
                $tab === 'documents',
                fn ($query) => $query->whereNotNull('document_request'),
                fn ($query) => $query->whereNull('document_request'),
            )
            ->latest()
            ->paginate(10)
            ->withQueryString();

        $pending = SellerApplication::query()
            ->where('status', SellerApplication::PENDING)
            ->toBase()
            ->selectRaw('count(*) as total, count(document_request) as documents')
            ->first();
        $waiting = (int) ($pending->documents ?? 0);

        return Inertia::render('admin/seller-applications/index', [
            'tab' => $tab,
            'counts' => ['new' => (int) ($pending->total ?? 0) - $waiting, 'documents' => $waiting],
            'sellerApplications' => $applications->through(function (SellerApplication $application): array {
                /** @var User $applicant */
                $applicant = $application->user;

                return [
                    'id' => $application->id,
                    'store_name' => $application->store_name,
                    'phone' => $application->phone,
                    'product_plan' => $application->product_plan,
                    'reason' => $application->reason,
                    'document_request' => $application->document_request,
                    'documents' => $application->documentLinks(),
                    'approval_blocker' => $this->resolveApprovalBlocker($applicant),
                    'user' => [
                        'name' => $applicant->name,
                        'email' => $applicant->email,
                    ],
                    'created_at' => $application->created_at?->toIso8601String(),
                ];
            }),
        ]);
    }

    private function resolveApprovalBlocker(User $applicant): ?string
    {
        if ($applicant->role !== UserRole::Buyer) {
            return 'Hanya akun buyer yang dapat dipromosikan menjadi seller.';
        }

        if ((bool) $applicant->getAttribute('has_active_sanction')) {
            return 'Pengajuan seller tidak dapat disetujui selama akun memiliki sanksi aktif.';
        }

        if ((bool) $applicant->getAttribute('has_active_orders')) {
            return 'Pengajuan seller tidak dapat disetujui selama buyer masih memiliki pesanan aktif.';
        }

        return null;
    }
}
