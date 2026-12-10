<?php

namespace App\Http\Controllers;

use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Events\OrderItemStatusChanged;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use App\Support\ConsignmentPayoutService;
use App\Support\ConsignmentTransitionService;
use App\Support\MoneyCalculationService;
use App\Support\NotificationDispatch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminJurusanConsignmentController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        $validated = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        // One query for the admin's UPs, their first picket officer and the
        // pending count the sidebar header needs (shared with the middleware below).
        $upJurusans = UpJurusan::query()
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->select(['id', 'name', 'admin_jurusan_id'])
            ->addSelect(['picket_name' => User::query()
                ->select('name')
                ->whereColumn('users.up_jurusan_id', 'up_jurusans.id')
                ->where('role', UserRole::PicketOfficer)
                ->orderBy('id')
                ->limit(1),
            ])
            ->withCount(['consignments as pending_consignments_count' => fn ($query) => $query
                ->where('status', UpJurusanConsignmentStatus::PendingApproval),
            ])
            ->get();
        $upJurusan = $upJurusans->first();
        $upJurusanIds = $upJurusans->modelKeys();
        $upJurusanNames = $upJurusans->pluck('name', 'id');

        HandleInertiaRequests::rememberAdminJurusanHeader(
            $request,
            $upJurusan?->name,
            (int) $upJurusan?->getAttribute('pending_consignments_count'),
        );

        $pendingApproval = UpJurusanConsignmentStatus::PendingApproval->value;
        $approved = UpJurusanConsignmentStatus::Approved->value;
        $onSale = [UpJurusanConsignmentStatus::Received->value, UpJurusanConsignmentStatus::Completed->value];
        $rejected = [UpJurusanConsignmentStatus::Rejected->value, UpJurusanConsignmentStatus::Cancelled->value];

        // Every tab count plus the paginator total in a single aggregate query.
        $counts = UpJurusanConsignment::query()
            ->whereIn('up_jurusan_id', $upJurusanIds)
            ->toBase()
            ->selectRaw('count(*) as total')
            ->selectRaw('coalesce(sum(case when status = ? then 1 else 0 end), 0) as pending_approval', [$pendingApproval])
            ->selectRaw('coalesce(sum(case when status = ? then 1 else 0 end), 0) as approved', [$approved])
            ->selectRaw('coalesce(sum(case when status in (?, ?) then 1 else 0 end), 0) as on_sale', $onSale)
            ->selectRaw('coalesce(sum(case when status in (?, ?) then 1 else 0 end), 0) as rejected', $rejected)
            ->first();

        $tabCounts = [
            'pending_approval' => (int) ($counts->pending_approval ?? 0),
            'approved' => (int) ($counts->approved ?? 0),
            'on_sale' => (int) ($counts->on_sale ?? 0),
            'rejected' => (int) ($counts->rejected ?? 0),
        ];

        $consignments = UpJurusanConsignment::query()
            ->whereIn('up_jurusan_id', $upJurusanIds)
            ->with([
                'seller:id,name,email',
                'product:id,name,price,image,description',
                'variant:id,name,price',
            ])
            ->latest()
            ->paginate(10, ['*'], 'page', null, (int) ($counts->total ?? 0))
            ->withQueryString();

        $picketName = $upJurusan?->getAttribute('picket_name');

        return Inertia::render('admin-jurusan/consignments/index', [
            'upJurusanName' => $upJurusan?->name,
            'picketName' => is_string($picketName) ? $picketName : null,
            'tabCounts' => $tabCounts,
            'consignments' => $consignments->through(fn (UpJurusanConsignment $consignment) => [
                'id' => $consignment->id,
                'seller_name' => $consignment->seller->name,
                'seller_email' => $consignment->seller->email,
                'product_name' => $consignment->displayName(),
                'product_image' => $consignment->product->image,
                'product_description' => $consignment->product->description,
                'unit_price' => $consignment->unitPrice(),
                'up_jurusan_name' => (string) $upJurusanNames->get($consignment->up_jurusan_id),
                'requested_quantity' => $consignment->requested_quantity,
                'received_quantity' => $consignment->received_quantity,
                'sold_quantity' => $consignment->sold_quantity,
                'commission_rate' => $consignment->commission_rate,
                'created_at' => $consignment->created_at?->toIso8601String(),
                'change_request' => $consignment->change_request,
                'status' => [
                    'code' => $consignment->status->value,
                    'label' => $consignment->statusLabel(),
                ],
            ]),
        ]);
    }

    public function show(Request $request, UpJurusanConsignment $consignment): Response
    {
        $this->authorizeAdminJurusan($request, $consignment);

        $consignment->load([
            'seller:id,name,email',
            'product:id,name,description,price,stock',
            'variant:id,name,price',
            'upJurusan:id,name,admin_jurusan_id',
        ]);
        $sellerEarnings = MoneyCalculationService::sellerEarningsFromOutMovements($consignment->id);
        $paidAmount = MoneyCalculationService::paidPayoutAmount($consignment->id);

        return Inertia::render('admin-jurusan/consignments/show', [
            'consignment' => [
                'id' => $consignment->id,
                'seller' => [
                    'id' => $consignment->seller->id,
                    'name' => $consignment->seller->name,
                    'email' => $consignment->seller->email,
                ],
                'product' => [
                    'id' => $consignment->product->id,
                    'name' => $consignment->displayName(),
                    'description' => $consignment->product->description,
                    'price' => $consignment->unitPrice(),
                    'stock' => $consignment->product->stock,
                ],
                'up_jurusan' => [
                    'id' => $consignment->upJurusan->id,
                    'name' => $consignment->upJurusan->name,
                ],
                'requested_quantity' => $consignment->requested_quantity,
                'received_quantity' => $consignment->received_quantity,
                'sold_quantity' => $consignment->sold_quantity,
                'commission_rate' => $consignment->commission_rate,
                'seller_earnings' => $sellerEarnings,
                'paid_amount' => $paidAmount,
                'unpaid_amount' => MoneyCalculationService::unpaidSellerAmount($consignment->id),
                'change_request' => $consignment->change_request,
                'status' => [
                    'code' => $consignment->status->value,
                    'label' => $consignment->statusLabel(),
                ],
                'created_at' => $consignment->created_at?->toIso8601String(),
            ],
        ]);
    }

    public function approve(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        $this->authorizeAdminJurusan($request, $consignment);

        $validated = $request->validate([
            'commission_rate' => ['required', 'integer', 'min:0', 'max:100'],
        ]);

        DB::transaction(function () use ($request, $consignment, $validated) {
            ConsignmentTransitionService::approve(
                $consignment,
                (int) $validated['commission_rate'],
                $request->user(),
            );

            OrderItemStatusChanged::dispatch(
                orderItemId: null,
                orderId: null,
                productId: $consignment->product_id,
                consignmentId: $consignment->id,
                productName: $consignment->displayName(),
                sellerName: $consignment->seller->name,
                buyerName: 'Admin Jurusan',
                action: 'disetujui dengan komisi '.$validated['commission_rate'].'%',
                picketId: null,
                consignmentStatus: UpJurusanConsignmentStatus::Approved->value,
            );
        });

        return to_route('admin-jurusan.consignments.index')
            ->with('success', 'Request titip barang disetujui.');
    }

    public function reject(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        $this->authorizeAdminJurusan($request, $consignment);

        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'max:1000'],
        ]);

        DB::transaction(function () use ($request, $consignment, $validated) {
            ConsignmentTransitionService::reject(
                $consignment,
                $validated['rejection_reason'],
                $request->user(),
            );

            OrderItemStatusChanged::dispatch(
                orderItemId: null,
                orderId: null,
                productId: $consignment->product_id,
                consignmentId: $consignment->id,
                productName: $consignment->displayName(),
                sellerName: $consignment->seller->name,
                buyerName: 'Admin Jurusan',
                action: 'ditolak: '.$validated['rejection_reason'],
                picketId: null,
                consignmentStatus: UpJurusanConsignmentStatus::Rejected->value,
            );
        });

        return to_route('admin-jurusan.consignments.index')
            ->with('success', 'Request titip barang ditolak.');
    }

    /**
     * Sends a pending request back to the seller with what to change.
     */
    public function askChanges(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        $this->authorizeAdminJurusan($request, $consignment);

        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:4'],
            'items.*' => ['string', 'max:120'],
            'message' => ['nullable', 'string', 'max:500'],
        ], ['items.required' => 'Pilih minimal satu yang perlu diubah.']);

        if ($consignment->status !== UpJurusanConsignmentStatus::PendingApproval) {
            throw ValidationException::withMessages(['items' => 'Pengajuan ini sudah diputuskan.']);
        }

        $consignment->update(['change_request' => [
            'items' => array_values($validated['items']),
            'message' => $validated['message'] ?? null,
            'asked_at' => now()->toIso8601String(),
        ]]);

        NotificationDispatch::toUser(
            $consignment->seller_id,
            'product',
            "consignment-changes:{$consignment->id}:".now()->timestamp,
            [
                'title' => "Titipan {$consignment->displayName()} perlu diubah",
                'description' => implode(', ', $validated['items']).(filled($validated['message'] ?? null) ? ". {$validated['message']}" : ''),
                'href' => route('seller.consignments.index', absolute: false),
            ],
        );

        return back()->with('success', 'Permintaan perubahan dikirim ke penjual.');
    }

    public function cancel(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        $this->authorizeAdminJurusan($request, $consignment);

        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        DB::transaction(function () use ($request, $consignment, $validated) {
            ConsignmentTransitionService::cancel(
                $consignment,
                $validated['note'] ?? null,
                $request->user(),
            );

            OrderItemStatusChanged::dispatch(
                orderItemId: null,
                orderId: null,
                productId: $consignment->product_id,
                consignmentId: $consignment->id,
                productName: $consignment->displayName(),
                sellerName: $consignment->seller->name,
                buyerName: 'Admin Jurusan',
                action: 'dibatalkan'.($validated['note'] ? ': '.$validated['note'] : ''),
                picketId: null,
                consignmentStatus: UpJurusanConsignmentStatus::Cancelled->value,
            );
        });

        return to_route('admin-jurusan.consignments.index')
            ->with('success', 'Request titip barang dibatalkan.');
    }

    public function payout(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        $this->authorizeAdminJurusan($request, $consignment);
        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:1'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $payout = ConsignmentPayoutService::execute(
            $consignment,
            $adminJurusan,
            (int) $validated['amount'],
            $validated['note'] ?? null,
        );

        NotificationDispatch::toUser(
            $consignment->seller_id,
            'payment',
            "seller-payout:{$payout->id}",
            [
                'title' => "Pencairan titipan {$consignment->displayName()} Rp ".number_format($payout->amount, 0, ',', '.'),
                'description' => 'Pencairan sebesar Rp '.number_format($payout->amount, 0, ',', '.')
                    .($payout->note ? " — {$payout->note}" : ''),
                'href' => route('seller.consignments.index', absolute: false),
                'data' => [
                    'payout_id' => $payout->id,
                    'amount' => $payout->amount,
                    'consignment_id' => $consignment->id,
                    'source' => 'consignment_payout',
                ],
            ],
        );

        return to_route('admin-jurusan.consignments.show', $consignment)
            ->with('success', 'Pencairan seller berhasil dicatat.');
    }

    private function authorizeAdminJurusan(Request $request, UpJurusanConsignment $consignment): void
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        $consignment->load('upJurusan:id,admin_jurusan_id');

        abort_unless($consignment->upJurusan->admin_jurusan_id === $adminJurusan->id, 403);
    }
}
