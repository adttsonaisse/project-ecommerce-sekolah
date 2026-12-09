<?php

namespace App\Http\Controllers;

use App\Enums\UpJurusanConsignmentStatus;
use App\Events\OrderItemStatusChanged;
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

        $upJurusan = UpJurusan::query()
            ->with('picketOfficers:id,name,up_jurusan_id')
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->first(['id', 'name', 'admin_jurusan_id']);

        $baseQuery = UpJurusanConsignment::query()
            ->whereHas('upJurusan', fn ($query) => $query->where('admin_jurusan_id', $adminJurusan->id));

        $consignments = (clone $baseQuery)
            ->with([
                'seller:id,name,email',
                'product:id,name,price,image,description',
                'variant:id,name,price',
                'upJurusan:id,name,admin_jurusan_id',
            ])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        $tabCounts = [
            'pending_approval' => (clone $baseQuery)->where('status', UpJurusanConsignmentStatus::PendingApproval)->count(),
            'approved' => (clone $baseQuery)->where('status', UpJurusanConsignmentStatus::Approved)->count(),
            'on_sale' => (clone $baseQuery)->whereIn('status', [UpJurusanConsignmentStatus::Received, UpJurusanConsignmentStatus::Completed])->count(),
            'rejected' => (clone $baseQuery)->whereIn('status', [UpJurusanConsignmentStatus::Rejected, UpJurusanConsignmentStatus::Cancelled])->count(),
        ];

        $picketName = $upJurusan?->picketOfficers->first()?->name;

        return Inertia::render('admin-jurusan/consignments/index', [
            'upJurusanName' => $upJurusan?->name,
            'picketName' => $picketName,
            'tabCounts' => $tabCounts,
            'consignments' => $consignments->through(fn (UpJurusanConsignment $consignment) => [
                'id' => $consignment->id,
                'seller_name' => $consignment->seller->name,
                'seller_email' => $consignment->seller->email,
                'product_name' => $consignment->displayName(),
                'product_image' => $consignment->product->image,
                'product_description' => $consignment->product->description,
                'unit_price' => $consignment->unitPrice(),
                'up_jurusan_name' => $consignment->upJurusan->name,
                'requested_quantity' => $consignment->requested_quantity,
                'received_quantity' => $consignment->received_quantity,
                'sold_quantity' => $consignment->sold_quantity,
                'commission_rate' => $consignment->commission_rate,
                'created_at' => $consignment->created_at?->toIso8601String(),
                'status' => [
                    'code' => $consignment->status->value,
                    'label' => $consignment->status->label(),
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
                'status' => [
                    'code' => $consignment->status->value,
                    'label' => $consignment->status->label(),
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
