<?php

namespace App\Http\Controllers;

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\BulkProductPhotoService;
use App\Services\ProductImportService;
use App\Services\ProductTemplateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SellerProductImportController extends Controller
{
    private const string SESSION_KEY = 'seller_product_import_batch';

    public function index(Request $request): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        /** @var array{product_ids?: array<int, int>, image_hints?: array<int|string, string>, summary?: array{created: int, skipped: int, errors: array<int, array{row: int, message: string}>}}|null $batch */
        $batch = $request->session()->get(self::SESSION_KEY);
        $batchIds = array_values(array_map('intval', $batch['product_ids'] ?? []));
        $imageHints = $batch['image_hints'] ?? [];
        $summary = $batch['summary'] ?? null;

        if ($batchIds !== []) {
            $products = Product::query()
                ->with(['category:id,name', 'variants'])
                ->where('seller_id', $seller->id)
                ->whereIn('id', $batchIds)
                ->where('status', ProductStatus::Draft)
                ->latest('id')
                ->get();
        } else {
            $products = Product::query()
                ->with(['category:id,name', 'variants'])
                ->where('seller_id', $seller->id)
                ->where('sales_method', ProductSalesMethod::SelfManaged)
                ->where('status', ProductStatus::Draft)
                ->whereNull('image')
                ->latest('id')
                ->limit(50)
                ->get();
        }

        return Inertia::render('seller/products/import', [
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

    public function downloadTemplate(ProductTemplateService $templateService): StreamedResponse
    {
        return $templateService->streamResponse('seller');
    }

    /**
     * Check a file before importing it.
     */
    public function preview(Request $request, ProductImportService $importService): JsonResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        return response()->json($importService->previewForSeller($this->importFile($request), $seller));
    }

    private function importFile(Request $request): UploadedFile
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv,txt', 'max:5120'],
        ], [
            'file.required' => 'Pilih file Excel atau CSV terlebih dahulu.',
            'file.mimes' => 'Format file harus .xlsx, .xls, atau .csv.',
            'file.max' => 'Ukuran file maksimal 5 MB.',
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');

        return $file;
    }

    public function store(Request $request, ProductImportService $importService): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();
        $file = $this->importFile($request);
        $result = $importService->importForSeller($file, $seller);

        $request->session()->put(self::SESSION_KEY, [
            'product_ids' => $result['product_ids'],
            'image_hints' => $result['image_hints'],
            'summary' => [
                'created' => $result['created'],
                'skipped' => $result['skipped'],
                'errors' => $result['errors'],
            ],
        ]);

        if ($result['created'] === 0) {
            return to_route('seller.products.import.index')
                ->with('error', 'Tidak ada produk yang berhasil di-import. Periksa detail baris yang dilewati.');
        }

        return to_route('seller.products.import.index')
            ->with('success', "{$result['created']} produk berhasil di-import sebagai Draft. Silakan lengkapi foto produk di bawah.");
    }

    public function storePhotos(Request $request, BulkProductPhotoService $photoService): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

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
            ->where('seller_id', $seller->id)
            ->whereIn('id', $allAffectedIds)
            ->get();

        $result = $photoService->process(
            ownedProducts: $ownedProducts,
            photosByProductId: $photosByProductId,
            targetProductIds: $targetProductIds,
            action: $action,
            mode: 'seller',
            seller: $seller,
        );

        if ($action === 'publish' && $result['missing_photo'] === 0 && $result['published'] > 0) {
            $request->session()->forget(self::SESSION_KEY);

            return to_route('seller.products.index')
                ->with('success', "{$result['published']} produk berhasil diajukan ke moderasi admin.");
        }

        $parts = [];
        if ($result['uploaded'] > 0) {
            $parts[] = "{$result['uploaded']} foto tersimpan";
        }
        if ($result['published'] > 0) {
            $parts[] = "{$result['published']} produk diajukan ke moderasi";
        }
        if ($result['missing_photo'] > 0) {
            $parts[] = "{$result['missing_photo']} produk masih menunggu foto (tetap Draft)";
        }

        $message = $parts !== []
            ? implode(', ', $parts).'.'
            : 'Perubahan draft berhasil disimpan.';

        return to_route('seller.products.import.index')
            ->with('success', $message);
    }
}
