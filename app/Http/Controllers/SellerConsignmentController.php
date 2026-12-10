<?php

namespace App\Http\Controllers;

use App\Enums\UpJurusanConsignmentStatus;
use App\Models\StoreConsignment;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\MoneyCalculationService;
use App\Support\NotificationDispatch;
use App\Support\StoreConsignments;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SellerConsignmentController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        $consignments = UpJurusanConsignment::query()
            ->with(['product:id,name,price', 'variant:id,name,price', 'upJurusan:id,name'])
            ->where('seller_id', $seller->id)
            ->latest()
            ->get();

        $earningsByConsignment = MoneyCalculationService::sellerEarningsMap($consignments->modelKeys());
        $paidByConsignment = MoneyCalculationService::paidPayoutMap($consignments->modelKeys());

        return Inertia::render('seller/consignments/index', [
            'consignments' => $consignments
                ->map(function (UpJurusanConsignment $consignment) use ($earningsByConsignment, $paidByConsignment): array {
                    $sellerEarnings = $earningsByConsignment[$consignment->id] ?? 0;
                    $paidAmount = $paidByConsignment[$consignment->id] ?? 0;

                    return [
                        'id' => $consignment->id,
                        'product_id' => $consignment->product_id,
                        'product_name' => $consignment->displayName(),
                        'product_price' => $consignment->unitPrice(),
                        'up_jurusan_id' => $consignment->up_jurusan_id,
                        'up_jurusan_name' => $consignment->upJurusan->name,
                        'note' => $consignment->note,
                        'change_request' => $consignment->change_request,
                        'created_at' => $consignment->created_at?->toIso8601String(),
                        'requested_quantity' => $consignment->requested_quantity,
                        'received_quantity' => $consignment->received_quantity,
                        'sold_quantity' => $consignment->sold_quantity,
                        'commission_rate' => $consignment->commission_rate,
                        'seller_earnings' => $sellerEarnings,
                        'paid_amount' => $paidAmount,
                        'unpaid_amount' => max(0, $sellerEarnings - $paidAmount),
                        'status' => [
                            'code' => $consignment->status->value,
                            'label' => $consignment->statusLabel(),
                        ],
                    ];
                })
                ->all(),
            'consignors' => StoreConsignments::payload(StoreConsignment::query()
                ->with(['seller:id,name', 'consignor:id,class_id', 'consignor.schoolClass:id,name', 'product:id,status,stock'])
                ->where('seller_id', $seller->id)
                ->latest('id')
                ->get()),
            'commissionThisMonth' => $this->commissionThisMonth($consignments->modelKeys()),
        ]);
    }

    /**
     * Answers a department admin's request for changes.
     */
    public function resubmit(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        abort_unless($consignment->seller_id === $seller->id, 403);

        $validated = $request->validate([
            'requested_quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        if ($consignment->status !== UpJurusanConsignmentStatus::PendingApproval || $consignment->change_request === null) {
            throw ValidationException::withMessages(['requested_quantity' => 'Pengajuan ini tidak menunggu perubahan.']);
        }

        $consignment->update([...$validated, 'change_request' => null]);

        NotificationDispatch::toUser(
            $consignment->upJurusan->admin_jurusan_id,
            'product',
            "consignment-resubmitted:{$consignment->id}:".now()->timestamp,
            [
                'title' => "{$seller->name} memperbarui pengajuan titip",
                'description' => "{$consignment->displayName()} · {$validated['requested_quantity']} pcs",
                'href' => route('admin-jurusan.consignments.show', $consignment, false),
            ],
        );

        return back()->with('success', 'Pengajuan dikirim ulang.');
    }

    /**
     * UP Jurusan's cut on this seller's consignment sales this month, net of
     * reversals. Display only; payouts keep using MoneyCalculationService.
     *
     * @param  array<int, int>  $consignmentIds
     */
    private function commissionThisMonth(array $consignmentIds): int
    {
        if ($consignmentIds === []) {
            return 0;
        }

        $start = now()->startOfMonth();
        $outIds = UpJurusanStockMovement::query()
            ->whereIn('up_jurusan_consignment_id', $consignmentIds)
            ->where('type', 'out')
            ->where('created_at', '>=', $start);

        $out = (int) (clone $outIds)->sum('commission_amount');
        $reversed = (int) UpJurusanStockMovement::query()
            ->whereIn('reverses_movement_id', (clone $outIds)->select('id'))
            ->sum('commission_amount');

        return max(0, $out - $reversed);
    }
}
