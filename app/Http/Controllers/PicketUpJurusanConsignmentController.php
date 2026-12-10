<?php

namespace App\Http\Controllers;

use App\Enums\NotificationType;
use App\Enums\OrderItemStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Events\DailyReportSubmitted;
use App\Events\OrderItemStatusChanged;
use App\Events\OrderPaymentApproved;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\ConsignmentTransitionService;
use App\Support\MoneyCalculationService;
use App\Support\NotificationDispatch;
use App\Support\OrderItemCancellation;
use App\Support\OrderItemFulfillment;
use App\Support\OrderSettlementService;
use App\Support\PaymentTransitionService;
use App\Support\ProductVariantSelection;
use App\Support\ReportAggregationService;
use App\Support\TransactionCode;
use App\Support\UniqueViolationRetry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PicketUpJurusanConsignmentController extends Controller
{
    private const EXCLUDED_CONSIGNMENT_STATUSES = [
        UpJurusanConsignmentStatus::Rejected->value,
        UpJurusanConsignmentStatus::Cancelled->value,
    ];

    public function index(Request $request): Response
    {
        return $this->pos($request);
    }

    public function dashboard(Request $request): Response
    {
        /** @var User $picket */
        $picket = $request->user();

        return Inertia::render('picket/dashboard', [
            ...$this->pageData($request),
            'stock_attention' => $this->stockAttention((int) $picket->up_jurusan_id),
        ]);
    }

    public function pos(Request $request): Response
    {
        /** @var User $picket */
        $picket = $request->user();
        $todaySales = UpJurusanPosSale::query()
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->whereDate('created_at', now()->toDateString())
            ->latest('id')
            ->get(['id', 'code', 'total_amount', 'created_at']);
        $lastSale = $todaySales->first();

        return Inertia::render('picket/up-jurusan/consignments/index', [
            ...$this->pageData($request),
            'today_sales' => [
                'count' => $todaySales->count(),
                'total' => (int) $todaySales->sum('total_amount'),
                'last_code' => $lastSale?->code,
                'last_at' => $lastSale?->created_at?->toIso8601String(),
            ],
        ]);
    }

    public function receiving(Request $request): Response
    {
        return Inertia::render('picket/receiving', $this->pageData($request));
    }

    public function orders(Request $request): Response
    {
        return Inertia::render('picket/orders', $this->pageData($request));
    }

    public function reports(Request $request): Response
    {
        /** @var User $picket */
        $picket = $request->user();

        return Inertia::render('picket/reports', [
            ...$this->pageData($request),
            'previous_reports' => $this->previousReports(
                (int) $picket->up_jurusan_id,
                (int) $picket->id,
            ),
        ]);
    }

    public function receipt(Request $request, UpJurusanPosSale $sale): Response
    {
        /** @var User $picket */
        $picket = $request->user();

        abort_unless($sale->up_jurusan_id === $picket->up_jurusan_id, 403);

        return $this->renderReceipt($sale);
    }

    /**
     * The same receipt for the buyer the sale was attached to.
     */
    public function buyerReceipt(Request $request, UpJurusanPosSale $sale): Response
    {
        abort_unless($sale->buyer_id !== null && $sale->buyer_id === $request->user()?->id, 403);

        return $this->renderReceipt($sale, forBuyer: true);
    }

    private function renderReceipt(UpJurusanPosSale $sale, bool $forBuyer = false): Response
    {
        $sale->load([
            'upJurusan:id,name',
            'user:id,name',
            'buyer:id,name',
            'movements.product:id,name',
            'movements.variant:id,name',
            'movements.consignment.product:id,name',
            'movements.consignment.variant:id,name',
        ]);

        return Inertia::render('picket/receipt', [
            'for_buyer' => $forBuyer,
            'sale' => [
                'buyer_name' => $sale->buyer?->name,
                'id' => $sale->id,
                'code' => $sale->code,
                'sold_at' => $sale->created_at?->toIso8601String(),
                'total_quantity' => $sale->total_quantity,
                'total_amount' => $sale->total_amount,
                'up_jurusan' => [
                    'id' => $sale->upJurusan->id,
                    'name' => $sale->upJurusan->name,
                ],
                'picket' => [
                    'id' => $sale->user->id,
                    'name' => $sale->user->name,
                ],
                'items' => $sale->movements
                    ->map(function (UpJurusanStockMovement $movement) {
                        return [
                            'id' => $movement->id,
                            'product_name' => $movement->displayName(),
                            'source' => $movement->up_jurusan_consignment_id === null ? 'Produk UP' : 'Titipan Seller',
                            'quantity' => $movement->quantity,
                            'unit_price' => $movement->unit_price,
                            'subtotal' => $movement->gross_amount,
                        ];
                    })
                    ->values()
                    ->all(),
            ],
        ]);
    }

    /**
     * @return array{
     *     up_jurusan: array{id: int, name: string, sales_pause: array{until: string|null, message: string|null}|null}|null,
     *     pos_products: array<int, array{key: string, id: int, variant_id: int|null, source: string, seller_name: string, product_name: string, price: int, available_quantity: int}>,
     *     daily_report: array{date: string, status: array{code: string, label: string}, total_sold: int, total_revenue: int, submitted_at: Carbon|null, items: array<int, array<string, mixed>>},
     *     consignments: array<int, array{id: int, seller_name: string, product_name: string, up_jurusan_name: string, requested_quantity: int, received_quantity: int, sold_quantity: int, status: array{code: string, label: string}}>,
     *     order_items: array<int, array{id: int, code: string, order_id: int, buyer_name: string, seller_name: string, product_name: string, quantity: int, subtotal: int, status: array{code: string, label: string}, created_at: string|null}>
     * }
     */
    private function pageData(Request $request): array
    {
        /** @var User $picket */
        $picket = $request->user();
        $picket->load('upJurusan');
        $today = now()->toDateString();
        $consignments = UpJurusanConsignment::query()
            ->with(['seller:id,name', 'product:id,name,price,image,category_id', 'product.category:id,name', 'variant:id,name,price', 'upJurusan:id,name'])
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->latest()
            ->get();
        $upProducts = Product::query()
            ->with(['upJurusan:id,name', 'variants', 'category:id,name'])
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->whereNull('seller_id')
            ->where('status', ProductStatus::Approved)
            ->where('stock', '>', 0)
            ->latest()
            ->get(['id', 'up_jurusan_id', 'category_id', 'name', 'price', 'stock', 'variant_label', 'image']);
        $dailyReport = UpJurusanDailyReport::query()
            ->with(['transactions.items'])
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->where('user_id', $picket->id)
            ->whereDate('report_date', $today)
            ->first();
        $dailyReportSummary = $dailyReport === null
            ? ReportAggregationService::picketDailyOpenSummary(
                (int) $picket->up_jurusan_id,
                (int) $picket->id,
                $today,
            )
            : [
                ...ReportAggregationService::dailyReportSnapshotPayload($dailyReport),
                'submitted_at' => $dailyReport->submitted_at,
            ];
        // Strict per-UP scope via stock movements for THIS order (order_id),
        // not loose catalog association. A line belongs to this UP only if a
        // movement for its order points at this UP (consignment UP, UP-owned
        // product, or delivery-fee UP). Orders without any movement yet
        // (e.g. pre-orders) fall back to catalog association so they stay visible.
        $upId = (int) $picket->up_jurusan_id;
        $orderItems = OrderItem::query()
            ->with([
                'order:id,code,user_id,created_at,cancelled_at,pickup_location',
                'order.user:id,name,class_id,position_id',
                'order.user.schoolClass:id,name',
                'order.user.position:id,code,name',
                'product:id,name,seller_id,up_jurusan_id',
                'product.seller:id,name',
                'product.upJurusan:id,name',
            ])
            ->whereHas('product', fn ($pq) => $pq->where('sales_method', ProductSalesMethod::UpJurusan))
            ->where(function ($query) use ($upId) {
                $query
                    ->whereExists(function ($exists) use ($upId) {
                        $exists->select(DB::raw(1))
                            ->from('up_jurusan_stock_movements as m')
                            ->whereColumn('m.order_id', 'order_items.order_id')
                            ->where(function ($src): void {
                                $src->whereNull('m.source')
                                    ->orWhere('m.source', '!=', StockMovementSource::DeliveryFee->value);
                            })
                            ->where(function ($mm) use ($upId) {
                                $mm->whereIn('m.up_jurusan_consignment_id', function ($sq) use ($upId) {
                                    $sq->select('id')
                                        ->from('up_jurusan_consignments')
                                        ->where('up_jurusan_id', $upId)
                                        ->whereColumn('product_id', 'order_items.product_id');
                                })
                                    ->orWhere(function ($prod) use ($upId) {
                                        $prod->whereColumn('m.product_id', 'order_items.product_id')
                                            ->whereIn('m.product_id', function ($sq) use ($upId) {
                                                $sq->select('id')
                                                    ->from('products')
                                                    ->where('up_jurusan_id', $upId)
                                                    ->whereNull('seller_id');
                                            });
                                    });
                            });
                    })
                    ->orWhere(function ($fallback) use ($upId) {
                        $fallback
                            ->whereNotExists(function ($exists) {
                                $exists->select(DB::raw(1))
                                    ->from('up_jurusan_stock_movements as m2')
                                    ->whereColumn('m2.order_id', 'order_items.order_id')
                                    ->where(function ($src): void {
                                        $src->whereNull('m2.source')
                                            ->orWhere('m2.source', '!=', StockMovementSource::DeliveryFee->value);
                                    })
                                    ->where(function ($match): void {
                                        $match->whereColumn('m2.product_id', 'order_items.product_id')
                                            ->orWhereIn('m2.up_jurusan_consignment_id', function ($sq) {
                                                $sq->select('id')
                                                    ->from('up_jurusan_consignments')
                                                    ->whereColumn('product_id', 'order_items.product_id');
                                            });
                                    });
                            })
                            ->whereHas('product', function ($pq) use ($upId) {
                                $pq->where(fn ($owned) => $owned->where('up_jurusan_id', $upId)->whereNull('seller_id'))
                                    ->orWhereHas('upJurusanConsignments', fn ($qq) => $qq
                                        ->where('up_jurusan_id', $upId)
                                        ->whereNotIn('status', self::EXCLUDED_CONSIGNMENT_STATUSES));
                            });
                    });
            })
            ->latest()
            ->limit(30)
            ->get();

        return [
            'up_jurusan' => $picket->upJurusan ? [
                'id' => $picket->upJurusan->id,
                'name' => $picket->upJurusan->name,
                'sales_pause' => $picket->upJurusan->salesPausePayload(),
            ] : null,
            'pos_products' => $consignments
                ->filter(fn (UpJurusanConsignment $consignment) => $consignment->received_quantity > $consignment->sold_quantity)
                ->map(fn (UpJurusanConsignment $consignment) => [
                    'key' => "consignment:{$consignment->id}",
                    'id' => $consignment->id,
                    'variant_id' => null,
                    'source' => 'consignment',
                    'seller_name' => $consignment->seller->name,
                    'product_name' => $consignment->displayName(),
                    'price' => $consignment->unitPrice(),
                    'available_quantity' => $consignment->received_quantity - $consignment->sold_quantity,
                    'image' => $consignment->product->image,
                    'category' => $consignment->product->category->name,
                ])
                ->concat($upProducts->flatMap(fn (Product $product) => $this->posProductEntries($product)))
                ->values()
                ->all(),
            'daily_report' => [
                'date' => $today,
                'status' => [
                    'code' => $dailyReport === null ? 'open' : 'submitted',
                    'label' => $dailyReport === null ? 'Terbuka' : 'Dikirim',
                ],
                'total_sold' => $dailyReportSummary['total_sold'],
                'total_revenue' => $dailyReportSummary['total_revenue'],
                'submitted_at' => $dailyReportSummary['submitted_at'],
                'items' => $dailyReportSummary['items'],
            ],
            'consignments' => $consignments
                ->map(fn (UpJurusanConsignment $consignment) => [
                    'id' => $consignment->id,
                    'seller_name' => $consignment->seller->name,
                    'product_name' => $consignment->displayName(),
                    'up_jurusan_name' => $consignment->upJurusan->name,
                    'requested_quantity' => $consignment->requested_quantity,
                    'received_quantity' => $consignment->received_quantity,
                    'sold_quantity' => $consignment->sold_quantity,
                    'image' => $consignment->product->image,
                    'unit_price' => $consignment->unitPrice(),
                    'commission_rate' => (int) ($consignment->commission_rate ?? 0),
                    'note' => $consignment->note,
                    'created_at' => $consignment->created_at?->toIso8601String(),
                    'updated_at' => $consignment->updated_at?->toIso8601String(),
                    'status' => [
                        'code' => $consignment->status->value,
                        'label' => $consignment->status->label(),
                    ],
                ])
                ->all(),
            'order_items' => $orderItems
                ->map(function (OrderItem $item) {
                    $ownerName = $item->product->seller_id === null
                        ? $item->product->upJurusan->name
                        : $item->product->seller->name;

                    return [
                        'id' => $item->id,
                        'code' => $item->order->code ?? "TRX-{$item->order_id}",
                        'order_id' => $item->order_id,
                        'buyer_name' => $item->order->user->name,
                        'buyer_meta' => $item->order->user->schoolClass?->name
                            ?? $item->order->user->position?->name,
                        'seller_name' => $ownerName,
                        'product_name' => $item->displayName(),
                        'quantity' => $item->quantity,
                        'subtotal' => $item->subtotal,
                        'status' => [
                            'code' => $item->status->value,
                            'label' => $item->status->label(),
                        ],
                        'status_changed_at' => $item->status_changed_at?->toIso8601String(),
                        'pre_order_note' => $item->pre_order_note,
                        'buyer_note' => $item->buyer_note,
                        'pickup_location' => $item->order->pickup_location,
                        'cancel_reason' => $item->cancel_reason,
                        'payment' => [
                            'status' => [
                                'code' => $item->payment_status->value,
                                'label' => $item->payment_status->label(),
                            ],
                            'method' => [
                                'code' => $item->payment_method->value,
                                'label' => $item->payment_method->label(),
                            ],
                            'confirmed_at' => $item->payment_confirmed_at?->toIso8601String(),
                            'rejection_reason' => $item->payment_rejection_reason,
                        ],
                        'created_at' => $item->created_at?->toIso8601String(),
                        'cancelled_at' => $item->order->cancelled_at?->toIso8601String(),
                    ];
                })
                ->all(),
        ];
    }

    /**
     * @return array<int, array{key: string, product_name: string, available_quantity: int, reference_quantity: int}>
     */
    private function stockAttention(int $upJurusanId): array
    {
        if ($upJurusanId <= 0) {
            return [];
        }

        $upProducts = Product::query()
            ->where('up_jurusan_id', $upJurusanId)
            ->whereNull('seller_id')
            ->where('status', ProductStatus::Approved)
            ->where('stock', '<=', 5)
            ->get(['id', 'name', 'stock'])
            ->map(fn (Product $product): array => [
                'key' => "product:{$product->id}",
                'product_name' => $product->name,
                'available_quantity' => (int) $product->stock,
                'reference_quantity' => max(10, (int) $product->stock),
            ]);

        $consignments = UpJurusanConsignment::query()
            ->with(['product:id,name', 'variant:id,name'])
            ->where('up_jurusan_id', $upJurusanId)
            ->where('status', UpJurusanConsignmentStatus::Received->value)
            ->where('received_quantity', '>', 0)
            ->whereRaw('(received_quantity - sold_quantity) <= 5')
            ->get()
            ->map(function (UpJurusanConsignment $consignment): array {
                $available = max(0, $consignment->received_quantity - $consignment->sold_quantity);

                return [
                    'key' => "consignment:{$consignment->id}",
                    'product_name' => $consignment->displayName(),
                    'available_quantity' => $available,
                    'reference_quantity' => max(10, $consignment->received_quantity),
                ];
            });

        return $upProducts
            ->concat($consignments)
            ->sortBy('available_quantity')
            ->take(6)
            ->values()
            ->all();
    }

    /**
     * @return array<int, array{id: int, report_date: string, total_sold: int, total_revenue: int, submitted_at: string|null}>
     */
    private function previousReports(int $upJurusanId, int $userId): array
    {
        if ($upJurusanId <= 0) {
            return [];
        }

        return UpJurusanDailyReport::query()
            ->where('up_jurusan_id', $upJurusanId)
            ->where('user_id', $userId)
            ->whereDate('report_date', '<', now()->toDateString())
            ->orderByDesc('report_date')
            ->limit(5)
            ->get(['id', 'report_date', 'total_sold', 'total_revenue', 'submitted_at'])
            ->map(fn (UpJurusanDailyReport $report): array => [
                'id' => $report->id,
                'report_date' => $report->report_date->toDateString(),
                'total_sold' => (int) $report->total_sold,
                'total_revenue' => (int) $report->total_revenue,
                'submitted_at' => $report->submitted_at?->toIso8601String(),
            ])
            ->values()
            ->all();
    }

    public function receive(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();
        $this->authorizePicket($picket, $consignment);

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($consignment, $picket, $validated) {
            ConsignmentTransitionService::receive(
                $consignment,
                (int) $validated['quantity'],
                $picket,
            );

            $consignment->refresh();

            $note = trim((string) ($validated['note'] ?? ''));

            if ($note !== '') {
                $consignment->update(['note' => $note]);
            }

            $consignment->loadMissing(['product:id,name', 'variant:id,name', 'seller:id,name']);

            OrderItemStatusChanged::dispatch(
                orderItemId: null,
                orderId: null,
                productId: $consignment->product_id,
                consignmentId: $consignment->id,
                productName: $consignment->displayName(),
                sellerName: $consignment->seller->name,
                buyerName: $picket->name,
                action: "diterima sebanyak {$validated['quantity']} pcs oleh {$picket->name}",
                picketId: null,
                consignmentStatus: $consignment->status->value,
            );
        });

        return to_route('picket.dashboard')
            ->with('success', 'Barang titipan berhasil diterima.');
    }

    public function release(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();
        $this->authorizePicket($picket, $consignment);
        $this->ensureDailyReportIsOpen($picket);

        $quantity = $this->quantity($request);

        $saleCode = null;
        $saleId = 0;

        UniqueViolationRetry::run(function () use ($consignment, $picket, $quantity, &$saleCode, &$saleId) {
            DB::transaction(function () use ($consignment, $picket, $quantity, &$saleCode, &$saleId) {
                $saleCode = $this->posSaleCode();
                $sale = UpJurusanPosSale::query()->create([
                    'up_jurusan_id' => $picket->up_jurusan_id,
                    'user_id' => $picket->id,
                    'code' => $saleCode,
                    'total_quantity' => $quantity,
                    'total_amount' => 0,
                ]);
                $saleId = $sale->id;

                /** @var UpJurusanConsignment $locked */
                $locked = UpJurusanConsignment::query()
                    ->with(['product:id,price', 'variant:id,price'])
                    ->whereKey($consignment->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $this->authorizePicket($picket, $locked);
                $totalAmount = $this->recordSale($picket, $locked, $quantity, $sale);

                $sale->update(['total_amount' => $totalAmount]);

                $locked->refresh();
                $locked->load(['product:id,name', 'variant:id,name', 'seller:id,name']);

                OrderItemStatusChanged::dispatch(
                    orderItemId: null,
                    orderId: null,
                    productId: $locked->product_id,
                    consignmentId: $locked->id,
                    productName: $locked->displayName(),
                    sellerName: $locked->seller->name,
                    buyerName: $picket->name,
                    action: "terjual {$quantity} pcs via POS ({$saleCode})",
                    picketId: null,
                    consignmentStatus: $locked->status->value,
                );
            });
        });

        return to_route('picket.pos')
            ->with('success', "Barang keluar berhasil dicatat. No transaksi: {$saleCode}.")
            ->with('receipt_url', route('picket.pos.receipt', $saleId, absolute: false));
    }

    public function storeSale(Request $request): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();
        $this->ensureDailyReportIsOpen($picket);

        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.id' => ['required', 'integer', 'min:1'],
            'items.*.source' => ['required', 'string', 'in:consignment,product'],
            'items.*.variant_id' => ['nullable', 'integer', 'min:1'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'buyer_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('role', UserRole::Buyer->value)],
        ]);
        $buyerId = isset($validated['buyer_id']) ? (int) $validated['buyer_id'] : null;

        [$saleCode, $saleId] = UniqueViolationRetry::run(
            fn (): array => DB::transaction(function () use ($validated, $picket, $buyerId): array {
                $sale = UpJurusanPosSale::query()->create([
                    'up_jurusan_id' => $picket->up_jurusan_id,
                    'user_id' => $picket->id,
                    'buyer_id' => $buyerId,
                    'code' => $this->posSaleCode(),
                    'total_quantity' => 0,
                    'total_amount' => 0,
                ]);
                $totalQuantity = 0;
                $totalAmount = 0;

                foreach ($validated['items'] as $item) {
                    if ($item['source'] === 'product') {
                        $product = Product::query()
                            ->whereKey($item['id'])
                            ->lockForUpdate()
                            ->firstOrFail();

                        $this->authorizeProductPicket($picket, $product);
                        $variant = ProductVariantSelection::resolve($product, $item['variant_id'] ?? null, 'items', lock: true);
                        $totalAmount += $this->recordProductSale($picket, $product, $variant, (int) $item['quantity'], $sale);
                        $totalQuantity += (int) $item['quantity'];

                        continue;
                    }

                    $consignment = UpJurusanConsignment::query()
                        ->with(['product:id,price', 'variant:id,price'])
                        ->whereKey($item['id'])
                        ->lockForUpdate()
                        ->firstOrFail();

                    $this->authorizePicket($picket, $consignment);
                    $totalAmount += $this->recordSale($picket, $consignment, (int) $item['quantity'], $sale);
                    $totalQuantity += (int) $item['quantity'];

                    $consignment->refresh();
                    $consignment->load(['product:id,name', 'variant:id,name', 'seller:id,name']);

                    OrderItemStatusChanged::dispatch(
                        orderItemId: null,
                        orderId: null,
                        productId: $consignment->product_id,
                        consignmentId: $consignment->id,
                        productName: $consignment->displayName(),
                        sellerName: $consignment->seller->name,
                        buyerName: $picket->name,
                        action: "terjual {$item['quantity']} pcs via POS ({$sale->code})",
                        picketId: null,
                        consignmentStatus: $consignment->status->value,
                    );
                }

                $sale->update([
                    'total_quantity' => $totalQuantity,
                    'total_amount' => $totalAmount,
                ]);

                return [$sale->code, $sale->id];
            }),
        );

        if ($buyerId !== null) {
            NotificationDispatch::toUser($buyerId, NotificationType::Order->value, "pos-sale:{$saleId}", [
                'title' => 'Struk belanja di '.($picket->upJurusan->name ?? 'UP Jurusan'),
                'description' => "Belanja langsung {$saleCode} sudah dicatat. Lihat strukmu di sini.",
                'href' => route('pos-receipts.show', $saleId, false),
            ]);
        }

        return to_route('picket.pos')
            ->with('success', "Penjualan berhasil dicatat. No transaksi: {$saleCode}.")
            ->with('receipt_url', route('picket.pos.receipt', $saleId, absolute: false));
    }

    public function storeReport(Request $request): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();
        $today = now()->toDateString();
        $payload = ReportAggregationService::picketDailySubmitPayload(
            (int) $picket->up_jurusan_id,
            (int) $picket->id,
            $today,
        );

        if ($payload['total_sold'] <= 0) {
            throw ValidationException::withMessages([
                'report' => 'Belum ada penjualan hari ini.',
            ]);
        }

        UniqueViolationRetry::run(
            fn (): UpJurusanDailyReport => DB::transaction(function () use ($picket, $payload, $today): UpJurusanDailyReport {
                $existingReport = UpJurusanDailyReport::query()
                    ->where('up_jurusan_id', $picket->up_jurusan_id)
                    ->where('user_id', $picket->id)
                    ->whereDate('report_date', $today)
                    ->lockForUpdate()
                    ->first();

                if ($existingReport !== null) {
                    return $existingReport;
                }

                $report = UpJurusanDailyReport::query()->create([
                    'up_jurusan_id' => $picket->up_jurusan_id,
                    'user_id' => $picket->id,
                    'report_date' => $today,
                    'total_sold' => $payload['total_sold'],
                    'total_revenue' => $payload['total_revenue'],
                    'submitted_at' => now(),
                ]);

                ReportAggregationService::snapshotDailyReportTransactions($report, $payload['items']);

                DailyReportSubmitted::dispatch(
                    reportId: $report->id,
                    picketName: $picket->name,
                    totalRevenue: $payload['total_revenue']
                );

                return $report;
            }),
        );

        return to_route('picket.reports')
            ->with('success', 'Laporan penjualan hari ini sudah dibuat.');
    }

    public function updateOrderStatus(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        $validated = $request->validate([
            'status' => ['required', 'string', Rule::enum(OrderItemStatus::class)],
        ]);

        DB::transaction(function () use ($orderItem, $picket, $validated) {
            /** @var OrderItem $current */
            $current = OrderItem::query()
                ->with([
                    'order:id,user_id',
                    'product.upJurusanConsignments:id,product_id,up_jurusan_id',
                    'product.seller:id,name',
                ])
                ->lockForUpdate()
                ->findOrFail($orderItem->id);

            $this->authorizeOrderItemPicket($picket, $current);

            $newStatus = OrderItemStatus::from($validated['status']);
            OrderItemFulfillment::assertCanAdvance($current, $newStatus);

            $sellerName = $current->product->seller_id
                ? $current->product->seller->name
                : $current->product->upJurusan->name;

            $current->update(['status' => $newStatus]);
            OrderSettlementService::sync($current->order);

            OrderItemStatusChanged::dispatch(
                orderItemId: $current->id,
                orderId: $current->order_id,
                productId: $current->product_id,
                consignmentId: null,
                productName: $current->displayName(),
                sellerName: $sellerName,
                buyerName: $current->order->user->name,
                action: "status diubah ke {$newStatus->label()}",
                picketId: $picket->id,
                consignmentStatus: null,
                itemStatus: $newStatus->value,
            );
        });

        return to_route('picket.orders')
            ->with('success', 'Status pesanan berhasil diperbarui.');
    }

    public function approveOrderPayment(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        $orderItem->load(['product.upJurusanConsignments:id,product_id,up_jurusan_id']);
        $this->authorizeOrderItemPicket($picket, $orderItem);

        PaymentTransitionService::approve($orderItem, $picket);

        OrderPaymentApproved::dispatch(
            orderItemId: $orderItem->id,
            orderNumber: $orderItem->order_code ?? "TRX-{$orderItem->order_id}",
            amount: $orderItem->subtotal,
            status: 'approved',
            processedBy: $picket->id
        );

        return back()->with('success', 'Pelunasan item berhasil dikonfirmasi.');
    }

    public function rejectOrderPayment(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        $validated = $request->validate([
            'payment_rejection_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $orderItem->load(['product.upJurusanConsignments:id,product_id,up_jurusan_id']);
        $this->authorizeOrderItemPicket($picket, $orderItem);

        PaymentTransitionService::reject(
            $orderItem,
            $picket,
            $validated['payment_rejection_reason'] ?? null,
        );

        OrderPaymentApproved::dispatch(
            orderItemId: $orderItem->id,
            orderNumber: $orderItem->order_code ?? "TRX-{$orderItem->order_id}",
            amount: $orderItem->subtotal,
            status: 'rejected',
            processedBy: $picket->id,
            rejectionReason: $orderItem->fresh()->payment_rejection_reason,
        );

        return back()->with('success', 'Pembayaran item ditolak.');
    }

    public function cancelOrderItem(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        $validated = $request->validate([
            'cancel_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $orderItem->load(['product.upJurusanConsignments:id,product_id,up_jurusan_id']);
        $this->authorizeOrderItemPicket($picket, $orderItem);

        OrderItemCancellation::cancelItem(
            $orderItem,
            $picket,
            $validated['cancel_reason'] ?? 'Dibatalkan oleh picket officer',
        );

        return back()->with('success', 'Item pesanan berhasil dibatalkan.');
    }

    private function quantity(Request $request): int
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        return (int) $validated['quantity'];
    }

    private function authorizePicket(User $picket, UpJurusanConsignment $consignment): void
    {
        abort_unless($picket->up_jurusan_id !== null && $consignment->up_jurusan_id === $picket->up_jurusan_id, 403);
    }

    private function authorizeProductPicket(User $picket, Product $product): void
    {
        abort_unless(
            $picket->up_jurusan_id !== null
            && $product->seller_id === null
            && $product->up_jurusan_id === $picket->up_jurusan_id
            && $product->status === ProductStatus::Approved,
            403,
        );
    }

    private function authorizeOrderItemPicket(User $picket, OrderItem $orderItem): void
    {
        abort_unless($picket->up_jurusan_id !== null, 403);

        $orderItem->loadMissing('product');

        abort_unless(
            $orderItem->product->sales_method === ProductSalesMethod::UpJurusan,
            403,
        );

        $upId = (int) $picket->up_jurusan_id;
        $productId = (int) $orderItem->product_id;

        // Strict item-level scope via stock movements for THIS order_id AND product_id,
        // excluding delivery_fee rows. Fallback applies only when this item has no
        // movement yet (e.g. pre-order) and restricts consignments to active statuses.
        $itemMovementBase = UpJurusanStockMovement::query()
            ->where('order_id', $orderItem->order_id)
            ->where(function ($q): void {
                $q->whereNull('source')
                    ->orWhere('source', '!=', StockMovementSource::DeliveryFee->value);
            })
            ->where(function ($q) use ($productId): void {
                $q->where('product_id', $productId)
                    ->orWhereHas('consignment', fn ($cq) => $cq->where('product_id', $productId));
            });

        if ((clone $itemMovementBase)->exists()) {
            $belongs = (clone $itemMovementBase)
                ->where(function ($query) use ($upId) {
                    $query
                        ->whereHas('consignment', fn ($q) => $q->where('up_jurusan_id', $upId))
                        ->orWhereHas('product', fn ($q) => $q->where('up_jurusan_id', $upId)->whereNull('seller_id'));
                })
                ->exists();

            abort_unless($belongs, 403);

            return;
        }

        $belongsByOwnership = ($orderItem->product->seller_id === null && (int) $orderItem->product->up_jurusan_id === $upId)
            || UpJurusanConsignment::query()
                ->where('product_id', $productId)
                ->where('up_jurusan_id', $upId)
                ->whereNotIn('status', self::EXCLUDED_CONSIGNMENT_STATUSES)
                ->exists();

        abort_unless($belongsByOwnership, 403);
    }

    private function ensureDailyReportIsOpen(User $picket): void
    {
        // Laporan harian bersifat per picket per UP (unique up,user,date);
        // scope harus menyertakan user_id agar laporan picket lain tidak
        // memblokir POS picket ini.
        $reportSubmitted = UpJurusanDailyReport::query()
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->where('user_id', $picket->id)
            ->whereDate('report_date', now()->toDateString())
            ->whereNotNull('submitted_at')
            ->exists();
        if ($reportSubmitted) {
            throw ValidationException::withMessages([
                'report' => 'Laporan hari ini sudah dikirim. Transaksi POS baru tidak bisa dicatat setelah laporan dikirim.',
            ]);
        }
    }

    private function recordSale(User $picket, UpJurusanConsignment $consignment, int $quantity, ?UpJurusanPosSale $sale = null): int
    {
        $money = MoneyCalculationService::consignmentSaleSplit(
            $consignment->unitPrice(),
            $quantity,
            (int) ($consignment->commission_rate ?? 0),
        );

        ConsignmentTransitionService::recordSold($consignment, $quantity);

        UpJurusanStockMovement::query()->create([
            'up_jurusan_consignment_id' => $consignment->id,
            'product_id' => null,
            'up_jurusan_pos_sale_id' => $sale?->id,
            'user_id' => $picket->id,
            'type' => 'out',
            'source' => StockMovementSource::PosSale,
            'quantity' => $quantity,
            ...$money,
        ]);

        return $money['gross_amount'];
    }

    private function recordProductSale(User $picket, Product $product, ?ProductVariant $variant, int $quantity, ?UpJurusanPosSale $sale = null): int
    {
        // Produk pre-order tidak punya stok fisik siap jual; POS hanya untuk ready stock.
        if ($product->isPreOrder()) {
            throw ValidationException::withMessages([
                'items' => "Produk {$product->name} adalah pre-order dan tidak dapat dijual via POS.",
            ]);
        }

        if ($quantity > $product->sellableStock($variant)) {
            throw ValidationException::withMessages([
                'quantity' => 'Jumlah keluar tidak boleh melebihi stok produk tersedia.',
            ]);
        }

        $money = MoneyCalculationService::upOwnedProductSaleSplit($product->unitPrice($variant), $quantity);

        if ($variant !== null) {
            $variant->update([
                'stock' => $variant->stock - $quantity,
            ]);
            $product->syncFromVariants();
        } else {
            $product->update([
                'stock' => $product->stock - $quantity,
            ]);
        }

        $product->dispatchLowStockNotificationIfReached($variant);

        UpJurusanStockMovement::query()->create([
            'up_jurusan_consignment_id' => null,
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'up_jurusan_pos_sale_id' => $sale?->id,
            'user_id' => $picket->id,
            'type' => 'out',
            'source' => StockMovementSource::PosSale,
            'quantity' => $quantity,
            ...$money,
        ]);

        return $money['gross_amount'];
    }

    /**
     * POS entries for one UP-owned product: one per in-stock variant, or the
     * product itself when it has no variants.
     *
     * @return array<int, array{key: string, id: int, variant_id: int|null, source: string, seller_name: string, product_name: string, price: int, available_quantity: int}>
     */
    private function posProductEntries(Product $product): array
    {
        $sellerName = $product->upJurusan->name ?? '-';

        if ($product->variants->isEmpty()) {
            return [[
                'key' => "product:{$product->id}",
                'id' => $product->id,
                'variant_id' => null,
                'source' => 'product',
                'seller_name' => $sellerName,
                'product_name' => $product->name,
                'price' => $product->price,
                'available_quantity' => $product->stock,
                'image' => $product->image,
                'category' => $product->category->name,
            ]];
        }

        return $product->variants
            ->filter(fn (ProductVariant $variant): bool => $variant->stock > 0)
            ->map(fn (ProductVariant $variant): array => [
                'key' => "product:{$product->id}:{$variant->id}",
                'id' => $product->id,
                'variant_id' => $variant->id,
                'source' => 'product',
                'seller_name' => $sellerName,
                'product_name' => "{$product->name} · {$variant->name}",
                'price' => $variant->price,
                'available_quantity' => $variant->stock,
                'image' => $product->image,
                'category' => $product->category->name,
            ])
            ->values()
            ->all();
    }

    private function posSaleCode(): string
    {
        return TransactionCode::unique(fn (string $code): bool => UpJurusanPosSale::query()->where('code', $code)->exists());
    }
}
