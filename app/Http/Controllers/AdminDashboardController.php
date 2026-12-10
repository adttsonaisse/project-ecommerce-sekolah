<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Product;
use App\Models\Sanction;
use App\Models\SellerApplication;
use App\Models\User;
use App\Support\OrderSettlementService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $validated = $request->validate([
            'period' => ['nullable', 'in:week,month,semester'],
        ]);

        return Inertia::render('dashboard', [
            'dashboard' => [
                'stats' => $this->stats(),
                'orderTrendData' => $this->orderTrendData(),
                'adminQueue' => $this->adminQueue(),
                'activities' => $this->activities(),
            ],
            // Only the export popup asks for this.
            'report' => Inertia::optional(fn () => $this->report($validated['period'] ?? 'month')),
        ]);
    }

    /**
     * @return array<string, array{title: string, head: list<string>, rows: list<list<int|string>>}>
     */
    private function report(string $period): array
    {
        $since = match ($period) {
            'week' => now()->startOfWeek(Carbon::MONDAY),
            'semester' => now()->subMonths(6)->startOfDay(),
            default => now()->startOfMonth(),
        };

        $sold = fn () => DB::table('order_items')
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->leftJoin('up_jurusans', 'up_jurusans.id', '=', 'products.up_jurusan_id')
            ->leftJoin('users', 'users.id', '=', 'products.seller_id')
            ->where('order_items.payment_status', PaymentStatus::Paid->value)
            ->where('order_items.status', '!=', OrderItemStatus::Cancelled->value)
            ->where('order_items.created_at', '>=', $since)
            ->selectRaw('SUM(order_items.quantity) as quantity, SUM(order_items.subtotal) as amount');

        $online = $sold()->whereNotNull('products.up_jurusan_id')
            ->addSelect('up_jurusans.name')->groupBy('up_jurusans.name')
            ->pluck('amount', 'name');
        $pos = DB::table('up_jurusan_pos_sales')
            ->join('up_jurusans', 'up_jurusans.id', '=', 'up_jurusan_pos_sales.up_jurusan_id')
            ->where('up_jurusan_pos_sales.created_at', '>=', $since)
            ->selectRaw('up_jurusans.name as name, SUM(up_jurusan_pos_sales.total_amount) as amount')
            ->groupBy('up_jurusans.name')
            ->pluck('amount', 'name');

        $row = fn (\stdClass $line): array => [(string) $line->name, (int) $line->quantity, (int) $line->amount];
        $orders = Order::query()->where('created_at', '>=', $since)->with('items:id,order_id,status,payment_status')->get();
        $orderStatuses = $orders->countBy(fn (Order $order) => OrderSettlementService::statusPayload($order)['label']);

        return [
            'departments' => [
                'title' => 'Penjualan per UP Jurusan',
                'head' => ['UP Jurusan', 'Online (Rp)', 'Kasir (Rp)', 'Total (Rp)'],
                'rows' => array_values($online->keys()->merge($pos->keys())->unique()->values()
                    ->map(fn (mixed $name): array => [
                        (string) $name,
                        (int) ($online[$name] ?? 0),
                        (int) ($pos[$name] ?? 0),
                        (int) ($online[$name] ?? 0) + (int) ($pos[$name] ?? 0),
                    ])
                    ->sortByDesc(fn (array $line) => $line[3])->all()),
            ],
            'sellers' => [
                'title' => 'Penjual teratas',
                'head' => ['Penjual', 'Terjual', 'Omzet (Rp)'],
                'rows' => array_values($sold()->whereNotNull('products.seller_id')
                    ->addSelect('users.name')->groupBy('users.id', 'users.name')
                    ->orderByDesc('amount')->limit(10)->get()->map($row)->all()),
            ],
            'products' => [
                'title' => 'Produk teratas',
                'head' => ['Produk', 'Terjual', 'Omzet (Rp)'],
                'rows' => array_values($sold()
                    ->addSelect('products.name')->groupBy('products.id', 'products.name')
                    ->orderByDesc('amount')->limit(10)->get()->map($row)->all()),
            ],
            'orders' => [
                'title' => 'Pesanan online',
                'head' => ['Status', 'Jumlah'],
                'rows' => array_values($orderStatuses
                    ->map(fn (int $total, string $label): array => [$label, $total])
                    ->push(['Butuh tinjauan manual', $orders->where('requires_manual_review', true)->count()])
                    ->all()),
            ],
            'sanctions' => [
                'title' => 'Sanksi diberikan',
                'head' => ['Jenis', 'Jumlah'],
                'rows' => array_values(Sanction::query()->where('starts_at', '>=', $since)->get(['id', 'type'])
                    ->countBy(fn (Sanction $sanction) => $sanction->type->label())
                    ->map(fn (int $total, string $label): array => [$label, $total])
                    ->all()),
            ],
            'users' => [
                'title' => 'Pengguna & penjual baru',
                'head' => ['Peran', 'Jumlah'],
                'rows' => array_values(User::query()->where('created_at', '>=', $since)->get(['id', 'role'])
                    ->countBy(fn (User $user) => $user->role->label())
                    ->map(fn (int $total, string $label): array => [$label, $total])
                    ->all()),
            ],
        ];
    }

    /**
     * @return array<int, array{label: string, value: string, context: string, tone: string, icon: string}>
     */
    private function stats(): array
    {
        $totalUsers = User::query()->count();
        $usersThisMonth = User::query()
            ->where('created_at', '>=', now()->startOfMonth())
            ->count();
        $sellerCount = $this->roleCount(UserRole::Seller);
        $totalProducts = Product::query()->count();
        $approvedProducts = Product::query()
            ->where('status', ProductStatus::Approved)
            ->count();
        $trackedOrders = Order::query()
            ->whereNotIn('payment_status', [PaymentStatus::Rejected->value, PaymentStatus::Refunded->value]);
        $totalOrders = (clone $trackedOrders)->count();
        $totalOrderValue = (int) (clone $trackedOrders)->sum('total_price');

        return [
            [
                'label' => 'Pengguna Terdaftar',
                'value' => $this->number($totalUsers),
                'context' => '+'.$this->number($usersThisMonth).' user bulan ini',
                'tone' => 'blue',
                'icon' => 'users',
            ],
            [
                'label' => 'Seller Terdaftar',
                'value' => $this->number($sellerCount),
                'context' => $this->number($sellerCount).' seller terdaftar',
                'tone' => 'emerald',
                'icon' => 'store',
            ],
            [
                'label' => 'Produk Aktif',
                'value' => $this->number($approvedProducts),
                'context' => $this->number($totalProducts).' total produk',
                'tone' => 'amber',
                'icon' => 'packageCheck',
            ],
            [
                'label' => 'Order Online',
                'value' => $this->number($totalOrders),
                'context' => 'Rp '.$this->number($totalOrderValue).' nilai order online tercatat',
                'tone' => 'rose',
                'icon' => 'walletCards',
            ],
        ];
    }

    /**
     * @return array<int, array{month: string, orders: int, revenue: int}>
     */
    private function orderTrendData(): array
    {
        $start = now()->startOfMonth()->subMonths(7);

        // Two grouped aggregates instead of materialising eight months of
        // rows into PHP. substr(created_at, 1, 7) is portable across
        // SQLite/MySQL/PostgreSQL because timestamps render as Y-m-d.
        $ordersByMonth = Order::query()
            ->whereNotIn('payment_status', [PaymentStatus::Rejected->value, PaymentStatus::Refunded->value])
            ->where('created_at', '>=', $start)
            ->selectRaw('substr(created_at, 1, 7) as month_key')
            ->selectRaw('COUNT(*) as total')
            ->groupByRaw('substr(created_at, 1, 7)')
            ->pluck('total', 'month_key')
            ->map(fn (mixed $total): int => (int) $total);

        $revenueByMonth = Order::query()
            ->whereNotIn('payment_status', [PaymentStatus::Rejected->value, PaymentStatus::Refunded->value])
            ->where('created_at', '>=', $start)
            ->selectRaw('substr(created_at, 1, 7) as month_key')
            ->selectRaw('COALESCE(SUM(total_price), 0) as total')
            ->groupByRaw('substr(created_at, 1, 7)')
            ->pluck('total', 'month_key')
            ->map(fn (mixed $total): int => (int) $total);

        return collect(range(0, 7))
            ->map(function (int $offset) use ($start, $ordersByMonth, $revenueByMonth): array {
                $month = $start->copy()->addMonths($offset);
                $key = $month->format('Y-m');

                return [
                    'month' => $month->translatedFormat('M'),
                    'orders' => $ordersByMonth[$key] ?? 0,
                    'revenue' => $revenueByMonth[$key] ?? 0,
                ];
            })
            ->all();
    }

    /**
     * @return array<int, array{key: string, type: string, title: string, owner: string, status: string, age: string, href: string}>
     */
    private function adminQueue(): array
    {
        $pendingProducts = Product::query()
            ->with('seller:id,name')
            ->where('status', ProductStatus::Pending)
            ->whereNotNull('seller_id')
            ->oldest()
            ->limit(6)
            ->get(['id', 'seller_id', 'name', 'created_at'])
            ->map(fn (Product $product) => [
                'key' => 'product-'.$product->id,
                'type' => 'Moderasi Produk',
                'title' => $product->name,
                'owner' => $product->seller->name,
                'status' => 'Menunggu',
                'age' => $product->created_at?->settings(['locale' => 'id'])->diffForHumans() ?? '-',
                'href' => route('admin.products.moderation.index', absolute: false),
                'created_at' => $product->created_at->timestamp,
            ]);

        $pendingApplications = SellerApplication::query()
            ->with('user:id,name')
            ->where('status', SellerApplication::PENDING)
            ->oldest()
            ->limit(6)
            ->get(['id', 'user_id', 'store_name', 'created_at'])
            ->map(fn (SellerApplication $application) => [
                'key' => 'seller-application-'.$application->id,
                'type' => 'Pengajuan Seller',
                'title' => $application->store_name,
                'owner' => $application->user->name,
                'status' => 'Menunggu',
                'age' => $application->created_at?->settings(['locale' => 'id'])->diffForHumans() ?? '-',
                'href' => route('admin.seller-applications.index', absolute: false),
                'created_at' => $application->created_at->timestamp,
            ]);

        return $pendingProducts
            ->concat($pendingApplications)
            ->sortBy('created_at')
            ->take(6)
            ->map(function (array $item) {
                unset($item['created_at']);

                return $item;
            })
            ->values()
            ->all();
    }

    /**
     * @return array<int, array{title: string, detail: string, time: string, icon: string, tone: string}>
     */
    private function activities(): array
    {
        return User::query()
            ->latest()
            ->limit(4)
            ->get(['id', 'name', 'role', 'created_at'])
            ->map(fn (User $user) => [
                'title' => 'User baru terdaftar',
                'detail' => $user->name.' terdaftar sebagai '.$user->role->label().'.',
                'time' => $user->created_at?->settings(['locale' => 'id'])->diffForHumans() ?? '-',
                'icon' => $this->activityIcon($user->role),
                'tone' => $this->activityTone($user->role),
            ])
            ->values()
            ->all();
    }

    private function roleCount(UserRole $role): int
    {
        return User::query()->where('role', $role->value)->count();
    }

    private function number(int $value): string
    {
        return number_format($value, 0, ',', '.');
    }

    private function activityIcon(UserRole $role): string
    {
        return match ($role) {
            UserRole::Admin => 'shieldCheck',
            UserRole::AdminJurusan => 'clipboardCheck',
            UserRole::Seller => 'store',
            UserRole::PicketOfficer => 'clipboardCheck',
            UserRole::Buyer => 'badgeCheck',
        };
    }

    private function activityTone(UserRole $role): string
    {
        return match ($role) {
            UserRole::Admin => 'blue',
            UserRole::AdminJurusan => 'amber',
            UserRole::Seller => 'emerald',
            UserRole::PicketOfficer => 'amber',
            UserRole::Buyer => 'blue',
        };
    }
}
