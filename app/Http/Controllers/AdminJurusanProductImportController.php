<?php

namespace App\Http\Controllers;

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusan;
use App\Models\User;
use App\Services\BulkProductPhotoService;
use App\Services\ProductImportService;
use App\Services\ProductTemplateService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminJurusanProductImportController extends Controller
{
    public function index(Request $request, UpJurusan $upJurusan): Response
    {
        $this->authorizeOwnership($request, $upJurusan);

        $sessionKey = $this->sessionKey($upJurusan);
        /** @var array{product_ids?: array<int, int>, image_hints?: array<int|string, string>, summary?: array{created: int, skipped: int, errors: array<int, array{row: int, message: string}>}}|null $batch */
        $batch = $request->session()->get($sessionKey);
        $batchIds = array_values(array_map('intval', $batch['product_ids'] ?? []));
        $imageHints = $batch['image_hints'] ?? [];
        $summary = $batch['summary'] ?? null;

        if ($batchIds !== []) {
            $products = Product::query()
                ->with(['category:id,name', 'variants'])
                ->where('up_jurusan_id', $upJurusan->id)
                ->whereNull('seller_id')
                ->whereIn('id', $batchIds)
                ->where('status', ProductStatus::Draft)
                ->latest('id')
                ->get();
        } else {
            $products = Product::query()
                ->with(['category:id,name', 'variants'])
                ->where('up_jurusan_id', $upJurusan->id)
                ->whereNull('seller_id')
                ->where('sales_method', ProductSalesMethod::UpJurusan)
                ->where('status', ProductStatus::Draft)
                ->whereNull('image')
                ->latest('id')
                ->limit(50)
                ->get();
        }

        return Inertia::render('admin-jurusan/up-jurusan/product-import', [
            'upJurusan' => [
                'id' => $upJurusan->id,
                'name' => $upJurusan->name,
            ],
            'batchProducts' => $products->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'category_name' => $product->category->name,
                'price' => $product->price,
                'original_price' => $product->original_price,
                'stock' => $product->stock,
                'variant_label' => $product->variant_label,
                'variants' => $product->variants
                    ->map(fn (ProductVariant $variant): array => [
                        'id' => $variant->id,
                        'name' => $variant->name,
                        'price' => $variant->price,
                        'stock' => $variant->stock,
                    ])
                    ->values()
                    ->all(),
                'is_pre_order' => $product->fulfillment_type === ProductFulfillmentType::PreOrder,
                'pre_order_estimate_days' => $product->pre_order_estimate_days,
                'status' => [
                    'code' => $product->status->value,
                    'label' => $product->status->label(),
                ],
                'image' => $product->image,
                'image_hint' => $imageHints[$product->id] ?? ($imageHints[(string) $product->id] ?? null),
            ])->values()->all(),
            'importSummary' => $summary,
            'hasActiveBatch' => $batchIds !== [],
        ]);
    }

    public function downloadTemplate(
        Request $request,
        UpJurusan $upJurusan,
        ProductTemplateService $templateService,
    ): StreamedResponse {
        $this->authorizeOwnership($request, $upJurusan);

        return $templateService->streamResponse('up_jurusan');
    }

    public function store(
        Request $request,
        UpJurusan $upJurusan,
        ProductImportService $importService,
    ): RedirectResponse {
        $this->authorizeOwnership($request, $upJurusan);

        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls', 'max:5120'],
        ], [
            'file.required' => 'Pilih file Excel terlebih dahulu.',
            'file.mimes' => 'Format file harus .xlsx atau .xls.',
            'file.max' => 'Ukuran file Excel maksimal 5 MB.',
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $result = $importService->importForUpJurusan($file, $upJurusan);

        $request->session()->put($this->sessionKey($upJurusan), [
            'product_ids' => $result['product_ids'],
            'image_hints' => $result['image_hints'],
            'summary' => [
                'created' => $result['created'],
                'skipped' => $result['skipped'],
                'errors' => $result['errors'],
            ],
        ]);

        if ($result['created'] === 0) {
            return to_route('admin-jurusan.up-jurusan.products.import.index', $upJurusan)
                ->with('error', 'Tidak ada produk yang berhasil di-import. Periksa detail baris yang dilewati.');
        }

        return to_route('admin-jurusan.up-jurusan.products.import.index', $upJurusan)
            ->with('success', "{$result['created']} produk UP Jurusan berhasil di-import sebagai Draft. Silakan lengkapi foto produk di bawah.");
    }

    public function storePhotos(
        Request $request,
        UpJurusan $upJurusan,
        BulkProductPhotoService $photoService,
    ): RedirectResponse {
        $this->authorizeOwnership($request, $upJurusan);

        $validated = $request->validate([
            'action' => ['required', Rule::in(['draft', 'publish'])],
            'product_ids' => ['required', 'array', 'min:1'],
            'product_ids.*' => ['integer'],
            'photos' => ['nullable', 'array'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'photos.*.image' => 'Setiap file yang diunggah harus berupa gambar.',
            'photos.*.mimes' => 'Foto produk harus berformat JPG, JPEG, PNG, atau WEBP.',
            'photos.*.max' => 'Ukuran tiap foto produk maksimal 2 MB.',
        ]);

        $action = (string) $validated['action'];
        $targetProductIds = array_values(array_map('intval', $validated['product_ids']));
        $photosByProductId = BulkProductPhotoService::extractUploadedPhotos($request);

        $allAffectedIds = array_values(array_unique([
            ...$targetProductIds,
            ...array_keys($photosByProductId),
        ]));

        $ownedProducts = Product::query()
            ->where('up_jurusan_id', $upJurusan->id)
            ->whereNull('seller_id')
            ->whereIn('id', $allAffectedIds)
            ->get();

        $result = $photoService->process(
            ownedProducts: $ownedProducts,
            photosByProductId: $photosByProductId,
            targetProductIds: $targetProductIds,
            action: $action,
            mode: 'up_jurusan',
        );

        if ($action === 'publish' && $result['missing_photo'] === 0 && $result['published'] > 0) {
            $request->session()->forget($this->sessionKey($upJurusan));

            return to_route('admin-jurusan.up-jurusan.show', $upJurusan)
                ->with('success', "{$result['published']} produk UP Jurusan berhasil dipublikasikan ke katalog.");
        }

        $parts = [];
        if ($result['uploaded'] > 0) {
            $parts[] = "{$result['uploaded']} foto tersimpan";
        }
        if ($result['published'] > 0) {
            $parts[] = "{$result['published']} produk dipublikasikan ke katalog";
        }
        if ($result['missing_photo'] > 0) {
            $parts[] = "{$result['missing_photo']} produk masih menunggu foto (tetap Draft)";
        }

        $message = $parts !== []
            ? implode(', ', $parts).'.'
            : 'Perubahan draft berhasil disimpan.';

        return to_route('admin-jurusan.up-jurusan.products.import.index', $upJurusan)
            ->with('success', $message);
    }

    private function authorizeOwnership(Request $request, UpJurusan $upJurusan): void
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);
    }

    private function sessionKey(UpJurusan $upJurusan): string
    {
        return "up_jurusan_product_import_batch.{$upJurusan->id}";
    }
}
