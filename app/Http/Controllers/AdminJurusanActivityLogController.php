<?php

namespace App\Http\Controllers;

use App\Enums\StockMovementSource;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanPayout;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanSemester;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\TableDownload;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * @phpstan-type ActivityLogEntry array{
 *     id: string,
 *     occurred_at: string,
 *     category: 'sale'|'stock'|'consignment'|'report',
 *     category_label: string,
 *     icon: string,
 *     tone: 'brand'|'ink'|'amber',
 *     message: string,
 *     actor_label: string,
 * }
 */
class AdminJurusanActivityLogController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        $validated = $request->validate([
            'category' => ['nullable', 'in:all,sale,stock,consignment,report'],
            'range' => ['nullable', 'in:7d,30d,all'],
        ]);

        $category = $validated['category'] ?? 'all';
        $range = $validated['range'] ?? '7d';

        $upJurusan = UpJurusan::query()
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->first(['id', 'name']);

        $entries = $this->collectEntries($adminJurusan, $upJurusan, $range);

        $filtered = $category === 'all'
            ? $entries
            : $entries->where('category', $category)->values();

        return Inertia::render('admin-jurusan/activity-log/index', [
            'upJurusanName' => $upJurusan?->name,
            'filters' => [
                'category' => $category,
                'range' => $range,
            ],
            'counts' => [
                'all' => $entries->count(),
                'sale' => $entries->where('category', 'sale')->count(),
                'stock' => $entries->where('category', 'stock')->count(),
                'consignment' => $entries->where('category', 'consignment')->count(),
                'report' => $entries->where('category', 'report')->count(),
            ],
            'entries' => $filtered->take(80)->values()->all(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        $validated = $request->validate([
            'category' => ['nullable', 'in:all,sale,stock,consignment,report'],
            'range' => ['nullable', 'in:7d,30d,all'],
            'categories' => ['nullable', 'array'],
            'categories.*' => ['in:sale,stock,consignment,report'],
            'format' => ['nullable', 'in:xlsx,csv'],
        ]);

        $category = $validated['category'] ?? 'all';
        $range = $validated['range'] ?? '7d';

        $upJurusan = UpJurusan::query()
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->first(['id', 'name']);

        // The page shows the latest entries; the audit file holds all of them.
        $entries = $this->collectEntries($adminJurusan, $upJurusan, $range, limited: false);

        if ($category !== 'all') {
            $entries = $entries->where('category', $category)->values();
        }

        if (isset($validated['categories'])) {
            $entries = $entries->whereIn('category', $validated['categories'])->values();
        }

        return TableDownload::make(
            'log-aktivitas-up',
            $validated['format'] ?? 'csv',
            ['Waktu', 'Kategori', 'Aktivitas', 'Pelaku'],
            array_values($entries->map(fn (array $entry): array => [
                $entry['occurred_at'],
                $entry['category_label'],
                $entry['message'],
                $entry['actor_label'],
            ])->all()),
        );
    }

    /**
     * @return Collection<int, ActivityLogEntry>
     */
    private function collectEntries(User $adminJurusan, ?UpJurusan $upJurusan, string $range, bool $limited = true): Collection
    {
        if ($upJurusan === null) {
            return collect();
        }

        $since = match ($range) {
            '7d' => now()->subDays(7)->startOfDay(),
            '30d' => now()->subDays(30)->startOfDay(),
            default => null,
        };
        // A closed semester's log is archived.
        $closedAt = UpJurusanSemester::lastClosedAt($upJurusan->id);

        if ($closedAt !== null && ($since === null || $since->lessThan($closedAt))) {
            $since = $closedAt;
        }

        /** @var Collection<int, ActivityLogEntry> $items */
        $items = collect();

        $sales = UpJurusanPosSale::query()
            ->with('user:id,name')
            ->where('up_jurusan_id', $upJurusan->id)
            ->when($since !== null, fn ($q) => $q->where('created_at', '>=', $since))
            ->latest()
            ->when($limited, fn ($q) => $q->limit(40))
            ->get();

        foreach ($sales as $sale) {
            $actorName = $sale->user?->name ?? 'Petugas Piket';
            $amount = 'Rp '.number_format($sale->total_amount, 0, ',', '.');
            $items->push([
                'id' => "sale-{$sale->id}",
                'occurred_at' => ($sale->created_at ?? now())->toIso8601String(),
                'category' => 'sale',
                'category_label' => 'Penjualan',
                'icon' => 'receipt',
                'tone' => 'brand',
                'message' => "{$actorName} menyelesaikan penjualan {$sale->code} · {$amount}",
                'actor_label' => $sale->user_id === $adminJurusan->id ? 'Anda' : 'Petugas',
            ]);
        }

        $consignments = UpJurusanConsignment::query()
            ->with(['seller:id,name', 'product:id,name', 'variant:id,name'])
            ->where('up_jurusan_id', $upJurusan->id)
            ->when($since !== null, fn ($q) => $q->where('updated_at', '>=', $since))
            ->latest('updated_at')
            ->when($limited, fn ($q) => $q->limit(40))
            ->get();

        foreach ($consignments as $consignment) {
            $product = $consignment->displayName();
            $seller = $consignment->seller?->name ?? 'Seller';
            $statusCode = $consignment->status->value;
            $timestamp = $consignment->updated_at ?? $consignment->created_at ?? now();

            $entry = match ($statusCode) {
                'approved' => [
                    'icon' => 'check',
                    'tone' => 'ink',
                    'message' => "Anda menyetujui titipan · {$product} dari {$seller} ({$consignment->requested_quantity} pcs)",
                    'actor_label' => 'Anda',
                ],
                'received', 'completed' => [
                    'icon' => 'package-check',
                    'tone' => 'brand',
                    'message' => "Verifikasi barang titipan #{$consignment->id} · {$product} ({$consignment->received_quantity}/{$consignment->requested_quantity} pcs)",
                    'actor_label' => 'Petugas',
                ],
                'rejected' => [
                    'icon' => 'x',
                    'tone' => 'ink',
                    'message' => "Anda menolak titipan · {$product} dari {$seller}",
                    'actor_label' => 'Anda',
                ],
                'cancelled' => [
                    'icon' => 'x',
                    'tone' => 'amber',
                    'message' => "Titipan dibatalkan · {$product} dari {$seller}",
                    'actor_label' => 'Anda',
                ],
                default => [
                    'icon' => 'package-plus',
                    'tone' => 'brand',
                    'message' => "{$seller} mengajukan titipan · {$product} ×{$consignment->requested_quantity}",
                    'actor_label' => 'Seller',
                ],
            };

            $items->push([
                'id' => "consignment-{$consignment->id}-{$statusCode}",
                'occurred_at' => Carbon::instance($timestamp)->toIso8601String(),
                'category' => 'consignment',
                'category_label' => 'Titipan',
                'icon' => $entry['icon'],
                'tone' => $entry['tone'],
                'message' => $entry['message'],
                'actor_label' => $entry['actor_label'],
            ]);
        }

        $reports = UpJurusanDailyReport::query()
            ->with('user:id,name')
            ->where('up_jurusan_id', $upJurusan->id)
            ->when($since !== null, fn ($q) => $q->where('submitted_at', '>=', $since))
            ->latest('submitted_at')
            ->when($limited, fn ($q) => $q->limit(25))
            ->get();

        foreach ($reports as $report) {
            $actorName = $report->user?->name ?? 'Petugas Piket';
            $revenue = 'Rp '.number_format($report->total_revenue, 0, ',', '.');
            $reportDate = $report->report_date->translatedFormat('d M');

            $items->push([
                'id' => "report-{$report->id}",
                'occurred_at' => ($report->submitted_at ?? $report->created_at ?? now())->toIso8601String(),
                'category' => 'report',
                'category_label' => 'Laporan',
                'icon' => 'file-text',
                'tone' => 'brand',
                'message' => "{$actorName} mengirim laporan harian {$reportDate} · {$revenue} ({$report->total_sold} item)",
                'actor_label' => 'Petugas',
            ]);
        }

        $stockMovements = UpJurusanStockMovement::query()
            ->with(['user:id,name', 'product:id,name', 'consignment.product:id,name', 'consignment.variant:id,name', 'variant:id,name'])
            ->where(function ($query) use ($upJurusan): void {
                $query->where('up_jurusan_id', $upJurusan->id)
                    ->orWhereHas('consignment', fn ($q) => $q->where('up_jurusan_id', $upJurusan->id))
                    ->orWhereHas('product', fn ($q) => $q->where('up_jurusan_id', $upJurusan->id));
            })
            ->whereIn('type', ['in', 'return'])
            ->where('quantity', '>', 0)
            ->when($since !== null, fn ($q) => $q->where('created_at', '>=', $since))
            ->latest()
            ->when($limited, fn ($q) => $q->limit(30))
            ->get();

        foreach ($stockMovements as $movement) {
            $actorName = $movement->user?->name ?? 'Sistem';
            $itemName = $movement->displayName();
            $actionText = match (true) {
                $movement->type === 'return' => "mengembalikan stok {$itemName} ×{$movement->quantity}",
                $movement->source === StockMovementSource::Reverse => "restock pembatalan {$itemName} ×{$movement->quantity}",
                $movement->up_jurusan_consignment_id !== null => "menerima stok titipan {$itemName} ×{$movement->quantity}",
                default => "menambahkan stok {$itemName} ×{$movement->quantity}",
            };

            $items->push([
                'id' => "stock-{$movement->id}",
                'occurred_at' => ($movement->created_at ?? now())->toIso8601String(),
                'category' => 'stock',
                'category_label' => 'Stok',
                'icon' => $movement->type === 'return' ? 'rotate-ccw' : 'package',
                'tone' => $movement->type === 'return' ? 'amber' : 'brand',
                'message' => "{$actorName} {$actionText}",
                'actor_label' => $movement->user_id === $adminJurusan->id ? 'Anda' : 'Petugas',
            ]);
        }

        $payouts = UpJurusanPayout::query()
            ->with(['consignment.seller:id,name', 'consignment.product:id,name', 'consignment.variant:id,name'])
            ->whereHas('consignment', fn ($q) => $q->where('up_jurusan_id', $upJurusan->id))
            ->when($since !== null, fn ($q) => $q->where('created_at', '>=', $since))
            ->latest()
            ->when($limited, fn ($q) => $q->limit(20))
            ->get();

        foreach ($payouts as $payout) {
            $amount = 'Rp '.number_format($payout->amount, 0, ',', '.');
            $sellerName = $payout->consignment?->seller?->name ?? 'Seller';
            $productName = $payout->consignment?->displayName() ?? 'Titipan';

            $items->push([
                'id' => "payout-{$payout->id}",
                'occurred_at' => ($payout->created_at ?? now())->toIso8601String(),
                'category' => 'consignment',
                'category_label' => 'Titipan',
                'icon' => 'wallet',
                'tone' => 'ink',
                'message' => "Anda mencatat pencairan {$amount} untuk {$sellerName} ({$productName})",
                'actor_label' => 'Anda',
            ]);
        }

        return $items
            ->sortByDesc('occurred_at')
            ->values();
    }
}
