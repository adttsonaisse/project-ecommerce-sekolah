<?php

namespace App\Http\Controllers;

use App\Enums\PaymentStatus;
use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Events\OrderItemStatusChanged;
use App\Events\ProductPendingModeration;
use App\Http\Requests\Seller\StoreProductRequest;
use App\Http\Requests\Seller\UpdateProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanPayout;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Services\ProductExportService;
use App\Support\ProductSlug;
use App\Support\ProductVariantSync;
use App\Support\StoreConsignments;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SellerProductController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $this->validateFilters($request);
        $query = $this->filteredProductsQuery($seller, $validated);

        $perPage = 12;
        $sort = $validated['sort'] ?? 'newest';

        $query->withSum(
            ['orderItems as sold_quantity' => fn (Builder $items) => $items->where('payment_status', PaymentStatus::Paid)],
            'quantity',
        );

        match ($sort) {
            'best' => $query->orderByDesc('sold_quantity')->latest(),
            'price_asc' => $query->orderBy('price')->latest(),
            'price_desc' => $query->orderByDesc('price')->latest(),
            'stock_asc' => $query->orderByRaw(Product::REAL_STOCK_SQL.' asc')->latest(),
            default => $query->latest(),
        };

        $products = $query->paginate($perPage)->withQueryString();
        $statusCounts = Product::query()
            ->where('seller_id', $seller->id)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');
        $categoryCounts = Product::query()
            ->where('seller_id', $seller->id)
            ->selectRaw('category_id, COUNT(*) as total')
            ->groupBy('category_id')
            ->pluck('total', 'category_id');

        return Inertia::render('seller/products/index', [
            'products' => $products->through(fn (Product $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'image' => $product->image,
                'is_consigned' => $product->usesConsignmentStock(),
                'sold' => (int) $product->getAttribute('sold_quantity'),
                'category' => [
                    'id' => $product->category->id,
                    'name' => $product->category->name,
                    'slug' => $product->category->slug,
                ],
                'price' => $product->price,
                'stock' => (int) $product->getAttribute('real_stock'),
                'is_pre_order' => $product->isPreOrder(),
                'fulfillment_type' => [
                    'code' => $product->fulfillment_type->value,
                    'label' => $product->fulfillment_type->label(),
                ],
                'pre_order_estimate_days' => $product->pre_order_estimate_days,
                'pre_order_deadline' => $product->pre_order_deadline?->toDateString(),
                'pre_order_min_quantity' => $product->pre_order_min_quantity,
                'variant_label' => $product->variant_label,
                'variants' => $product->variants
                    ->map(fn (ProductVariant $variant): array => $variant->payload($product))
                    ->values()
                    ->all(),
                'status' => [
                    'code' => $product->status->value,
                    'label' => $product->status->label(),
                ],
            ]),
            'categories' => $this->categoryOptions(),
            'categoryCounts' => $categoryCounts->mapWithKeys(fn (mixed $total, mixed $id) => [(string) $id => (int) $total])->all(),
            'statusCounts' => collect(ProductStatus::cases())
                ->mapWithKeys(fn (ProductStatus $status) => [$status->value => (int) ($statusCounts[$status->value] ?? 0)])
                ->all(),
            'filters' => [
                'q' => $validated['q'] ?? '',
                'status' => $validated['status'] ?? '',
                'category_id' => $validated['category_id'] ?? '',
                'stock' => $validated['stock'] ?? '',
                'sort' => $sort,
            ],
        ]);
    }

    public function export(Request $request, ProductExportService $exportService): StreamedResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $this->validateFilters($request);
        $products = $this->filteredProductsQuery($seller, $validated)
            ->latest()
            ->get();

        $spreadsheet = $exportService->buildForSeller($products);
        $filename = 'export-produk-seller-'.now()->format('Y-m-d').'.xlsx';

        return $exportService->streamResponse($spreadsheet, $filename);
    }

    /**
     * @return array{q?: string|null, status?: string|null, category_id?: int|string|null, stock?: string|null, sort?: string|null, page?: int|string|null}
     */
    private function validateFilters(Request $request): array
    {
        /** @var array{q?: string|null, status?: string|null, category_id?: int|string|null, stock?: string|null, sort?: string|null, page?: int|string|null} $validated */
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::enum(ProductStatus::class)],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')],
            'stock' => ['nullable', Rule::in(['all', 'low', 'out'])],
            'sort' => ['nullable', Rule::in(['newest', 'best', 'price_asc', 'price_desc', 'stock_asc'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return $validated;
    }

    /**
     * @param  array{q?: string|null, status?: string|null, category_id?: int|string|null, stock?: string|null}  $validated
     * @return Builder<Product>
     */
    private function filteredProductsQuery(User $seller, array $validated): Builder
    {
        $query = Product::query()
            ->select('products.*')
            ->selectRaw(Product::REAL_STOCK_SQL.' as real_stock')
            ->with(['category:id,name,slug', 'variants.upJurusanConsignments'])
            ->where('seller_id', $seller->id);

        if ($search = $validated['q'] ?? null) {
            $escaped = addcslashes($search, '%_\\');
            $query->where(function ($q) use ($escaped) {
                $q->where('name', 'like', "%{$escaped}%")
                    ->orWhere('slug', 'like', "%{$escaped}%");
            });
        }

        if ($status = $validated['status'] ?? null) {
            $query->where('status', $status);
        }

        if ($categoryId = $validated['category_id'] ?? null) {
            $query->where('category_id', $categoryId);
        }

        if ($stock = $validated['stock'] ?? null) {
            match ($stock) {
                'out' => $query->whereRaw(Product::REAL_STOCK_SQL.' = 0'),
                'low' => $query->lowStock(Product::REAL_STOCK_SQL),
                default => null,
            };
        }

        return $query;
    }

    public function create(): Response
    {
        return Inertia::render('seller/products/create', [
            'categories' => $this->categoryOptions(),
            'upJurusans' => $this->upJurusanOptions(),
            'lowStockThreshold' => Product::LOW_STOCK_THRESHOLD,
        ]);
    }

    public function store(StoreProductRequest $request): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();
        $validated = $request->validated();
        $salesMethod = ProductSalesMethod::from(
            $validated['sales_method'] ?? ProductSalesMethod::SelfManaged->value,
        );
        $fulfillmentType = ProductFulfillmentType::from(
            $validated['fulfillment_type'] ?? ProductFulfillmentType::ReadyStock->value,
        );

        if ($salesMethod === ProductSalesMethod::UpJurusan && $fulfillmentType === ProductFulfillmentType::PreOrder) {
            throw ValidationException::withMessages([
                'fulfillment_type' => 'Produk titipan UP Jurusan tidak mendukung pre-order.',
            ]);
        }

        $imagePath = null;
        $newImagePath = null;
        $image = $request->file('image');

        if ($image instanceof UploadedFile) {
            $storedImage = $image->store('products', 'r2');
            $imagePath = $storedImage === false ? null : $storedImage;
            $newImagePath = $imagePath;
        }

        $requestedStatus = $salesMethod === ProductSalesMethod::UpJurusan
            ? ProductStatus::Pending
            : ProductStatus::from($validated['status'] ?? ProductStatus::Pending->value);

        $productName = (string) ($validated['name'] ?? '');
        $categoryId = (int) ($validated['category_id'] ?? 0);
        $description = (string) ($validated['description'] ?? '');
        $price = (int) ($validated['price'] ?? 0);
        $originalPrice = isset($validated['original_price'])
            ? (int) $validated['original_price']
            : null;
        $stock = (int) ($validated['stock'] ?? 0);
        $upJurusanId = isset($validated['up_jurusan_id']) ? (int) $validated['up_jurusan_id'] : 0;
        $requestedQuantity = (int) ($validated['requested_quantity'] ?? 0);
        $preOrderEstimateDays = isset($validated['pre_order_estimate_days']) ? (int) $validated['pre_order_estimate_days'] : 0;
        $preOrderDeadline = ! empty($validated['pre_order_deadline'])
            ? Carbon::parse($validated['pre_order_deadline'])->toDateString()
            : null;
        $preOrderMinQuantity = isset($validated['pre_order_min_quantity'])
            ? (int) $validated['pre_order_min_quantity']
            : null;
        $preOrderNote = isset($validated['pre_order_note']) && trim((string) $validated['pre_order_note']) !== ''
            ? trim((string) $validated['pre_order_note'])
            : null;

        /** @var array<int, array<string, mixed>>|null $variantRows */
        $variantRows = $request->hasVariants() ? $validated['variants'] : null;
        $variantLabel = $variantRows !== null ? (string) $validated['variant_label'] : null;

        $createdProductId = null;
        $moderationDispatched = false;
        // UpJurusan+PreOrder ditolak di atas, jadi alur titipan selalu ReadyStock.
        $createsConsignment = $salesMethod === ProductSalesMethod::UpJurusan
            && $requestedStatus === ProductStatus::Pending;

        try {
            DB::transaction(function () use ($seller, $imagePath, $salesMethod, $fulfillmentType, $requestedStatus, $createsConsignment, $productName, $categoryId, $description, $price, $originalPrice, $stock, $upJurusanId, $requestedQuantity, $preOrderEstimateDays, $preOrderDeadline, $preOrderMinQuantity, $preOrderNote, $variantRows, $variantLabel, &$createdProductId, &$moderationDispatched) {
                $product = Product::query()->create([
                    'seller_id' => $seller->id,
                    'category_id' => $categoryId,
                    'name' => $productName,
                    'slug' => ProductSlug::unique($productName),
                    'description' => $description,
                    'price' => $price,
                    'original_price' => $originalPrice,
                    'stock' => $salesMethod === ProductSalesMethod::UpJurusan ? 0 : $stock,
                    'sales_method' => $salesMethod,
                    'fulfillment_type' => $fulfillmentType,
                    'pre_order_estimate_days' => $fulfillmentType === ProductFulfillmentType::PreOrder
                        ? $preOrderEstimateDays
                        : null,
                    'pre_order_deadline' => $fulfillmentType === ProductFulfillmentType::PreOrder
                        ? $preOrderDeadline
                        : null,
                    'pre_order_min_quantity' => $fulfillmentType === ProductFulfillmentType::PreOrder
                        ? $preOrderMinQuantity
                        : null,
                    'pre_order_note' => $fulfillmentType === ProductFulfillmentType::PreOrder
                        ? $preOrderNote
                        : null,
                    'status' => $requestedStatus,
                    'image' => $imagePath,
                ]);

                $createdProductId = $product->id;

                // A variant product consigns each variant as its own request;
                // the form stock of a variant is its requested quantity.
                $variantConsignments = $variantRows !== null
                    ? ProductVariantSync::sync($product, $variantRows, $variantLabel, $seller, $createsConsignment ? $upJurusanId : null)
                    : [];

                if ($createsConsignment) {
                    $consignment = $variantConsignments[0] ?? UpJurusanConsignment::query()->create([
                        'seller_id' => $seller->id,
                        'product_id' => $product->id,
                        'up_jurusan_id' => $upJurusanId,
                        'requested_quantity' => $requestedQuantity,
                        'status' => UpJurusanConsignmentStatus::PendingApproval,
                    ]);
                    $variantCount = count($variantConsignments);

                    OrderItemStatusChanged::dispatch(
                        orderItemId: null,
                        orderId: null,
                        productId: $product->id,
                        consignmentId: $consignment->id,
                        productName: $productName,
                        sellerName: $seller->name,
                        buyerName: $seller->name,
                        action: $variantCount > 0
                            ? "pengajuan titip barang baru ({$variantCount} varian) menunggu persetujuan"
                            : 'pengajuan titip barang baru menunggu persetujuan',
                        picketId: null,
                        consignmentStatus: UpJurusanConsignmentStatus::PendingApproval->value,
                    );
                }

                if ($createsConsignment) {
                    ProductPendingModeration::dispatch(
                        productId: $product->id,
                        productName: $productName,
                        sellerId: $seller->id,
                        sellerName: $seller->name
                    );
                    $moderationDispatched = true;
                }
            });
        } catch (\Throwable $exception) {
            // The file was stored before the transaction; remove it so a
            // failed insert does not leave an orphaned upload behind.
            if ($newImagePath !== null && Storage::disk('r2')->delete($newImagePath) === false) {
                Log::warning('Failed to delete orphaned product image after failed store', [
                    'path' => $newImagePath,
                ]);
            }

            throw $exception;
        }

        // Dispatch SETELAH transaksi sukses untuk setiap produk yang berakhir
        // Pending dan belum di-dispatch di dalam transaksi. Aturan per
        // kombinasi: SelfManaged + Pending (ReadyStock maupun PreOrder)
        // di-dispatch di sini; UpJurusan + ReadyStock + Pending sudah
        // di-dispatch di dalam transaksi (flag di atas mencegah dobel);
        // UpJurusan + PreOrder + Pending tidak dicakup blok konsinyasi
        // maupun blok moderasi in-tx sehingga di-dispatch di sini.
        if (
            $requestedStatus === ProductStatus::Pending
            && $createdProductId !== null
            && ! $moderationDispatched
        ) {
            ProductPendingModeration::dispatch(
                productId: $createdProductId,
                productName: $productName,
                sellerId: $seller->id,
                sellerName: $seller->name
            );
        }

        return to_route('seller.products.index');
    }

    public function edit(Request $request, Product $product): Response
    {
        $this->authorizeOwner($request, $product);
        $product->load(['category:id,name,slug', 'variants.upJurusanConsignments']);

        return Inertia::render('seller/products/edit', [
            'lowStockThreshold' => Product::LOW_STOCK_THRESHOLD,
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'category_id' => $product->category_id,
                'description' => $product->description,
                'price' => $product->price,
                'original_price' => $product->original_price,
                'stock' => $product->stock,
                'is_consigned' => $product->usesConsignmentStock(),
                'rejection_reason' => $product->rejection_reason,
                'price_locked' => StoreConsignments::isOnShelf($product),
                'variant_label' => $product->variant_label,
                'variants' => $product->variants
                    ->map(fn (ProductVariant $variant): array => [
                        ...$variant->payload($product),
                        'has_consignment' => $variant->upJurusanConsignments->isNotEmpty(),
                    ])
                    ->values()
                    ->all(),
                'fulfillment_type' => [
                    'code' => $product->fulfillment_type->value,
                    'label' => $product->fulfillment_type->label(),
                ],
                'pre_order_estimate_days' => $product->pre_order_estimate_days,
                'pre_order_deadline' => $product->pre_order_deadline?->toDateString(),
                'pre_order_min_quantity' => $product->pre_order_min_quantity,
                'pre_order_note' => $product->pre_order_note,
                'image' => $product->image,
                'status' => [
                    'code' => $product->status->value,
                    'label' => $product->status->label(),
                ],
            ],
            'categories' => $this->categoryOptions(),
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product): RedirectResponse
    {
        $this->authorizeOwner($request, $product);
        $validated = $request->validated();

        $fulfillmentType = ProductFulfillmentType::from(
            $validated['fulfillment_type'] ?? ProductFulfillmentType::ReadyStock->value,
        );

        if ($product->sales_method === ProductSalesMethod::UpJurusan && $fulfillmentType === ProductFulfillmentType::PreOrder) {
            throw ValidationException::withMessages([
                'fulfillment_type' => 'Produk titipan UP Jurusan tidak mendukung pre-order.',
            ]);
        }

        $requestedPrice = (int) ($validated['price'] ?? $product->price);
        // Variant products guard each variant's price in ProductVariantSync.
        if (
            ! $request->hasVariants()
            && $product->sales_method === ProductSalesMethod::UpJurusan
            && $requestedPrice !== (int) $product->price
            && $product->upJurusanConsignments()
                ->whereIn('status', [
                    UpJurusanConsignmentStatus::Approved->value,
                    UpJurusanConsignmentStatus::Received->value,
                ])
                ->exists()
        ) {
            throw ValidationException::withMessages([
                'price' => 'Harga produk titipan tidak dapat diubah selama masih ada titipan aktif di UP Jurusan.',
            ]);
        }

        if (StoreConsignments::isOnShelf($product)) {
            if ($request->hasVariants()) {
                throw ValidationException::withMessages([
                    'variants' => 'Barang titipan di tokomu tidak bisa dibuat bervarian.',
                ]);
            }

            if ($requestedPrice !== (int) $product->price) {
                throw ValidationException::withMessages([
                    'price' => 'Harga mengikuti perjanjian dengan penitip sampai titipannya berakhir.',
                ]);
            }
        }

        $oldImagePath = $product->image;
        $imagePath = $product->image;
        $newImagePath = null;
        $image = $request->file('image');

        if ($image instanceof UploadedFile) {
            $storedImage = $image->store('products', 'r2');
            if ($storedImage !== false) {
                $imagePath = $storedImage;
                $newImagePath = $storedImage;
            }
        }

        $requestedStatus = ProductStatus::from(
            $validated['status'] ?? $product->status->value,
        );
        $oldStatus = $product->status;

        $productName = (string) ($validated['name'] ?? $product->name);
        $isPreOrder = $fulfillmentType === ProductFulfillmentType::PreOrder;

        /** @var array<int, array<string, mixed>>|null $variantRows */
        $variantRows = $request->hasVariants() ? $validated['variants'] : null;
        $variantLabel = $variantRows !== null ? (string) $validated['variant_label'] : null;
        $newStatus = $this->nextStatusAfterSellerUpdate(
            $product,
            $requestedStatus,
            $newImagePath !== null || $this->changesWhatBuyersRead($product, $validated, $variantRows, $variantLabel),
        );
        /** @var User $seller */
        $seller = $request->user();
        $newConsignments = [];

        try {
            DB::transaction(function () use ($product, $validated, $productName, $fulfillmentType, $isPreOrder, $newStatus, $imagePath, $variantRows, $variantLabel, $seller, &$newConsignments): void {
                $product->update([
                    'category_id' => (int) ($validated['category_id'] ?? $product->category_id),
                    'name' => $productName,
                    'slug' => ProductSlug::unique($productName, $product),
                    'description' => (string) ($validated['description'] ?? $product->description),
                    'price' => (int) ($validated['price'] ?? $product->price),
                    'original_price' => isset($validated['original_price'])
                        ? (int) $validated['original_price']
                        : null,
                    'fulfillment_type' => $fulfillmentType,
                    'pre_order_estimate_days' => $isPreOrder
                        ? (int) ($validated['pre_order_estimate_days'] ?? 0)
                        : null,
                    'pre_order_deadline' => $isPreOrder && ! empty($validated['pre_order_deadline'])
                        ? Carbon::parse($validated['pre_order_deadline'])->toDateString()
                        : null,
                    'pre_order_min_quantity' => $isPreOrder && isset($validated['pre_order_min_quantity'])
                        ? (int) $validated['pre_order_min_quantity']
                        : null,
                    'pre_order_note' => $isPreOrder && isset($validated['pre_order_note']) && trim((string) $validated['pre_order_note']) !== ''
                        ? trim((string) $validated['pre_order_note'])
                        : null,
                    'status' => $newStatus,
                    'rejection_reason' => $newStatus === ProductStatus::Rejected ? $product->rejection_reason : null,
                    'image' => $imagePath,
                ]);

                $newConsignments = ProductVariantSync::sync($product, $variantRows, $variantLabel, $seller);
            });
        } catch (\Throwable $exception) {
            // A newly stored replacement must not outlive a failed update.
            if ($newImagePath !== null && Storage::disk('r2')->delete($newImagePath) === false) {
                Log::warning('Failed to delete replacement product image after failed update', [
                    'path' => $newImagePath,
                ]);
            }

            throw $exception;
        }

        if ($oldImagePath && $imagePath !== $oldImagePath) {
            $this->deleteProductImage($oldImagePath);
        }

        // Dispatch SETELAH update sukses: hanya saat transisi ke Pending
        // (lama != Pending, baru == Pending). Key format dijaga
        // listener/event: admin-product-moderation:{id} (admin) dan
        // admin-product-pending:{id} (seller).
        foreach ($newConsignments as $consignment) {
            OrderItemStatusChanged::dispatch(
                orderItemId: null,
                orderId: null,
                productId: $product->id,
                consignmentId: $consignment->id,
                productName: $product->name,
                sellerName: $seller->name,
                buyerName: $seller->name,
                action: 'pengajuan titip varian baru menunggu persetujuan',
                picketId: null,
                consignmentStatus: UpJurusanConsignmentStatus::PendingApproval->value,
            );
        }

        if ($oldStatus !== ProductStatus::Pending && $newStatus === ProductStatus::Pending) {
            ProductPendingModeration::dispatch(
                productId: $product->id,
                productName: $product->name,
                sellerId: $seller->id,
                sellerName: $seller->name
            );
        }

        return to_route('seller.products.index')->with('success', match (true) {
            $newStatus === ProductStatus::Pending && $oldStatus !== ProductStatus::Pending => 'Produk disimpan dan menunggu review admin.',
            $newStatus === ProductStatus::Approved => 'Perubahan disimpan dan langsung tampil di katalog.',
            default => 'Perubahan disimpan.',
        });
    }

    /**
     * Names, texts, and the category are what an admin checks. Prices and
     * stock are the seller's own.
     *
     * @param  array<string, mixed>  $validated
     * @param  array<int, array<string, mixed>>|null  $variantRows
     */
    private function changesWhatBuyersRead(Product $product, array $validated, ?array $variantRows, ?string $variantLabel): bool
    {
        $plain = fn (mixed $text): string => trim(str_replace("\r\n", "\n", (string) $text));
        $variantNames = array_map(fn (array $row): string => $plain($row['name']), $variantRows ?? []);

        return $plain($validated['name'] ?? $product->name) !== $plain($product->name)
            || $plain($validated['description'] ?? $product->description) !== $plain($product->description)
            || (int) ($validated['category_id'] ?? $product->category_id) !== $product->category_id
            || $plain($validated['pre_order_note'] ?? null) !== $plain($product->pre_order_note)
            || $plain($variantLabel) !== $plain($product->variant_label)
            || array_diff($variantNames, $product->variants()->pluck('name')->all()) !== [];
    }

    private function nextStatusAfterSellerUpdate(Product $product, ProductStatus $requestedStatus, bool $needsReview): ProductStatus
    {
        if ($product->status === ProductStatus::Draft) {
            return $requestedStatus === ProductStatus::Pending
                ? ProductStatus::Pending
                : ProductStatus::Draft;
        }

        if ($product->status === ProductStatus::Approved && $needsReview) {
            return ProductStatus::Pending;
        }

        // Saving a rejected product is how a seller asks for another look.
        if ($product->status === ProductStatus::Rejected) {
            return ProductStatus::Pending;
        }

        return $product->status;
    }

    public function destroy(Request $request, Product $product): RedirectResponse
    {
        $this->authorizeOwner($request, $product);

        $oldImagePath = DB::transaction(function () use ($product): ?string {
            /** @var Product $locked */
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);

            if ($locked->orderItems()->exists()) {
                throw ValidationException::withMessages([
                    'product' => 'Produk tidak dapat dihapus karena sudah memiliki riwayat pesanan.',
                ])->redirectTo(route('seller.products.index'));
            }

            if (StoreConsignments::isOnShelf($locked)) {
                throw ValidationException::withMessages([
                    'product' => 'Produk ini titipan orang lain. Akhiri titipannya dulu di menu Titip Barang.',
                ])->redirectTo(route('seller.products.index'));
            }

            // Ledger guards first: consignments, stock movements, and payouts are
            // ON DELETE RESTRICT, so refuse with a friendly 422 before the
            // database raises a QueryException. (cart_items and wishlists are
            // cascadeOnDelete, so they are removed automatically with the product
            // and need no guard here.)
            $consignmentIds = $locked->upJurusanConsignments()->pluck('id');

            if ($consignmentIds->isNotEmpty()) {
                $hasPayout = UpJurusanPayout::query()
                    ->whereIn('up_jurusan_consignment_id', $consignmentIds)
                    ->exists();

                throw ValidationException::withMessages([
                    'product' => $hasPayout
                        ? 'Produk tidak dapat dihapus karena sudah memiliki riwayat payout UP Jurusan.'
                        : 'Produk tidak dapat dihapus karena memiliki riwayat titipan UP Jurusan.',
                ])->redirectTo(route('seller.products.index'));
            }

            if (UpJurusanStockMovement::query()->where('product_id', $locked->id)->exists()) {
                throw ValidationException::withMessages([
                    'product' => 'Produk tidak dapat dihapus karena memiliki riwayat pergerakan stok UP Jurusan.',
                ])->redirectTo(route('seller.products.index'));
            }

            $imagePath = $locked->image;
            $locked->delete();

            return $imagePath;
        });

        if ($oldImagePath) {
            $this->deleteProductImage($oldImagePath);
        }

        return to_route('seller.products.index')
            ->with('success', 'Produk berhasil dihapus.');
    }

    /**
     * @return array<int, array{id: int, name: string, slug: string}>
     */
    private function categoryOptions(): array
    {
        return Category::query()
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->map(fn (Category $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<int, array{id: int, name: string}>
     */
    private function upJurusanOptions(): array
    {
        return UpJurusan::query()
            ->where('accepts_consignment', true)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (UpJurusan $upJurusan) => [
                'id' => $upJurusan->id,
                'name' => $upJurusan->name,
            ])
            ->values()
            ->all();
    }

    private function authorizeOwner(Request $request, Product $product): void
    {
        /** @var User $seller */
        $seller = $request->user();

        abort_unless($product->seller_id === $seller->id, 403);
    }

    /**
     * Hapus gambar dari disk R2; gambar lama yang masih di disk lokal
     * ikut dibersihkan. Menghapus file yang tidak ada adalah no-op.
     */
    private function deleteProductImage(string $path): void
    {
        if (Storage::disk('r2')->delete($path) === false) {
            Log::warning('Failed to delete product image from r2', ['path' => $path]);
        }
        Storage::disk('public')->delete($path);
    }
}
