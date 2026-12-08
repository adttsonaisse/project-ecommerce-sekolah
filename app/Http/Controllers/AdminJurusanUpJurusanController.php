<?php

namespace App\Http\Controllers;

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use App\Services\ProductExportService;
use App\Support\ActorLifecycle;
use App\Support\ProductSlug;
use App\Support\ReportAggregationService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminJurusanUpJurusanController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        return Inertia::render('admin-jurusan/up-jurusan/index', [
            'upJurusans' => UpJurusan::query()
                ->with([
                    'picketOfficers:id,name,email,up_jurusan_id',
                    'products' => fn ($query) => $query
                        ->whereNull('seller_id')
                        ->with('category:id,name')
                        ->latest()
                        ->select(['id', 'up_jurusan_id', 'category_id', 'name', 'price', 'stock', 'status']),
                ])
                ->where('admin_jurusan_id', $adminJurusan->id)
                ->latest()
                ->get(['id', 'name', 'description', 'admin_jurusan_id'])
                ->map(function (UpJurusan $upJurusan) {
                    $revenueChart = $this->revenueChart($upJurusan);

                    return [
                        'id' => $upJurusan->id,
                        'name' => $upJurusan->name,
                        'description' => $upJurusan->description,
                        'picket_officers' => $upJurusan->picketOfficers
                            ->map(fn (User $picket) => [
                                'id' => $picket->id,
                                'name' => $picket->name,
                                'email' => $picket->email,
                                'up_jurusan_id' => $picket->up_jurusan_id,
                            ])
                            ->all(),
                        'products' => $upJurusan->products
                            ->map(fn (Product $product) => [
                                'id' => $product->id,
                                'name' => $product->name,
                                'category_name' => $product->category->name,
                                'price' => $product->price,
                                'stock' => $product->stock,
                                'status' => [
                                    'code' => $product->status->value,
                                    'label' => $product->status->label(),
                                ],
                            ])
                            ->all(),
                        'revenue_chart' => $revenueChart,
                        'summary' => $this->summary($upJurusan, $revenueChart),
                    ];
                })
                ->all(),
            'picketOptions' => User::query()
                ->where('role', UserRole::PicketOfficer)
                ->where(function ($query) use ($adminJurusan) {
                    $query
                        ->whereNull('up_jurusan_id')
                        ->orWhereHas('upJurusan', fn ($query) => $query->where('admin_jurusan_id', $adminJurusan->id));
                })
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'up_jurusan_id'])
                ->all(),
            'categories' => Category::query()
                ->orderBy('name')
                ->get(['id', 'name'])
                ->all(),
        ]);
    }

    public function show(Request $request, UpJurusan $upJurusan): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        $upJurusan->load([
            'picketOfficers:id,name,email,up_jurusan_id',
            'products' => fn ($query) => $query
                ->whereNull('seller_id')
                ->with(['category:id,name', 'variants:id,product_id,name,price,stock,position'])
                ->latest()
                ->select(['id', 'up_jurusan_id', 'category_id', 'name', 'price', 'stock', 'status', 'variant_label']),
        ]);

        $revenueChart = $this->revenueChart($upJurusan);

        return Inertia::render('admin-jurusan/up-jurusan/show', [
            'upJurusan' => [
                'id' => $upJurusan->id,
                'name' => $upJurusan->name,
                'description' => $upJurusan->description,
                'picket_officers' => $upJurusan->picketOfficers
                    ->map(fn (User $picket) => [
                        'id' => $picket->id,
                        'name' => $picket->name,
                        'email' => $picket->email,
                        'up_jurusan_id' => $picket->up_jurusan_id,
                    ])
                    ->all(),
                'products' => $upJurusan->products
                    ->map(fn (Product $product) => [
                        'id' => $product->id,
                        'name' => $product->name,
                        'category_name' => $product->category->name,
                        'price' => $product->price,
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
                        'status' => [
                            'code' => $product->status->value,
                            'label' => $product->status->label(),
                        ],
                    ])
                    ->all(),
                'revenue_chart' => $revenueChart,
                'summary' => $this->summary($upJurusan, $revenueChart),
            ],
            'categories' => Category::query()
                ->orderBy('name')
                ->get(['id', 'name'])
                ->all(),
        ]);
    }

    public function exportProducts(
        Request $request,
        UpJurusan $upJurusan,
        ProductExportService $exportService,
    ): StreamedResponse {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        $products = Product::query()
            ->with(['category:id,name', 'variants'])
            ->where('up_jurusan_id', $upJurusan->id)
            ->whereNull('seller_id')
            ->latest()
            ->get();

        $spreadsheet = $exportService->buildForUpJurusan($products);
        $upSlug = Str::slug($upJurusan->name);
        $identifier = $upSlug !== '' ? $upSlug : (string) $upJurusan->id;
        $filename = 'export-produk-up-'.$identifier.'-'.now()->format('Y-m-d').'.xlsx';

        return $exportService->streamResponse($spreadsheet, $filename);
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        if (UpJurusan::query()->where('admin_jurusan_id', $adminJurusan->id)->exists()) {
            throw ValidationException::withMessages([
                'up_jurusan' => 'Admin jurusan hanya dapat memiliki satu UP Jurusan.',
            ])->redirectTo(route('admin-jurusan.up-jurusan.index'));
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        UpJurusan::query()->create([
            'admin_jurusan_id' => $adminJurusan->id,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
        ]);

        return to_route('admin-jurusan.up-jurusan.index')
            ->with('success', 'UP Jurusan berhasil dibuat.');
    }

    public function createPicket(Request $request): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        $upJurusan = UpJurusan::query()
            ->with('picketOfficers:id,name,email,up_jurusan_id')
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->latest()
            ->first(['id', 'name', 'description', 'admin_jurusan_id']);

        return Inertia::render('admin-jurusan/picket-officer/create', [
            'upJurusan' => $upJurusan ? [
                'id' => $upJurusan->id,
                'name' => $upJurusan->name,
                'description' => $upJurusan->description,
                'picket_officers' => $upJurusan->picketOfficers
                    ->map(fn (User $picket) => [
                        'id' => $picket->id,
                        'name' => $picket->name,
                        'email' => $picket->email,
                    ])
                    ->all(),
            ] : null,
        ]);
    }

    public function assignPicket(Request $request, UpJurusan $upJurusan): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        $validated = $request->validate([
            'picket_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('role', UserRole::PicketOfficer->value)),
            ],
        ]);

        // Scope check before taking row locks: only an unassigned picket or
        // one already serving this UP may be assigned. Anything else is a
        // consistent 422 instead of a 404 from the locked lookup below.
        $candidate = User::query()->whereKey($validated['picket_id'])->firstOrFail();

        if ($candidate->up_jurusan_id !== null && (int) $candidate->up_jurusan_id !== (int) $upJurusan->id) {
            throw ValidationException::withMessages([
                'picket_id' => 'Picket officer sudah ditugaskan ke UP Jurusan lain.',
            ])->redirectTo(route('admin-jurusan.up-jurusan.index'));
        }

        DB::transaction(function () use ($upJurusan, $validated) {
            UpJurusan::query()
                ->whereKey($upJurusan->id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var User $picket */
            $picket = User::query()
                ->whereKey($validated['picket_id'])
                ->where('role', UserRole::PicketOfficer)
                ->lockForUpdate()
                ->firstOrFail();

            if ($picket->up_jurusan_id !== null && $picket->up_jurusan_id !== $upJurusan->id) {
                throw ValidationException::withMessages([
                    'picket_id' => 'Picket officer sudah ditugaskan ke UP Jurusan lain.',
                ])->redirectTo(route('admin-jurusan.up-jurusan.index'));
            }

            $currentPicket = User::query()
                ->where('role', UserRole::PicketOfficer)
                ->where('up_jurusan_id', $upJurusan->id)
                ->whereKeyNot($picket->id)
                ->lockForUpdate()
                ->first();

            if ($currentPicket !== null) {
                ActorLifecycle::assertCanReassignPicket($upJurusan);
                $this->authorize('reassignPicket', $upJurusan);
                // up_jurusan_id is not mass-assignable; assign explicitly.
                $currentPicket->up_jurusan_id = null;
                $currentPicket->save();
            }

            try {
                // up_jurusan_id is not mass-assignable; assign explicitly.
                $picket->up_jurusan_id = $upJurusan->id;
                $picket->save();
            } catch (UniqueConstraintViolationException) {
                throw ValidationException::withMessages([
                    'picket_id' => 'UP Jurusan ini sudah memiliki picket officer.',
                ])->redirectTo(route('admin-jurusan.up-jurusan.index'));
            }
        });

        return to_route('admin-jurusan.up-jurusan.index')
            ->with('success', 'Picket officer berhasil ditugaskan.');
    }

    public function unassignPicket(Request $request, UpJurusan $upJurusan): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        DB::transaction(function () use ($upJurusan): void {
            /** @var UpJurusan $locked */
            $locked = UpJurusan::query()->lockForUpdate()->findOrFail($upJurusan->id);

            ActorLifecycle::assertCanReassignPicket($locked);
            $this->authorize('reassignPicket', $locked);

            $picket = User::query()
                ->where('role', UserRole::PicketOfficer)
                ->where('up_jurusan_id', $locked->id)
                ->lockForUpdate()
                ->first();

            if ($picket === null) {
                throw ValidationException::withMessages([
                    'picket_id' => 'UP Jurusan ini belum memiliki picket officer.',
                ])->redirectTo(route('admin-jurusan.up-jurusan.index'));
            }

            // up_jurusan_id is not mass-assignable; assign explicitly.
            $picket->up_jurusan_id = null;
            $picket->save();
        });

        return to_route('admin-jurusan.up-jurusan.index')
            ->with('success', 'Picket officer berhasil dilepas.');
    }

    public function destroy(Request $request, UpJurusan $upJurusan): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        DB::transaction(function () use ($upJurusan): void {
            /** @var UpJurusan $locked */
            $locked = UpJurusan::query()->lockForUpdate()->findOrFail($upJurusan->id);

            ActorLifecycle::assertCanDeleteUpJurusan($locked);
            $this->authorize('delete', $locked);

            $locked->delete();
        });

        return to_route('admin-jurusan.up-jurusan.index')
            ->with('success', 'UP Jurusan berhasil dihapus.');
    }

    public function storePicket(Request $request, UpJurusan $upJurusan): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        if ($this->hasPicketOfficer($upJurusan)) {
            throw ValidationException::withMessages([
                'email' => 'UP Jurusan ini sudah memiliki satu picket officer.',
            ])->redirectTo(route('admin-jurusan.picket-officer.create'));
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        try {
            // Role and up_jurusan_id are not mass-assignable; set explicitly.
            $picket = new User([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);
            $picket->role = UserRole::PicketOfficer;
            $picket->up_jurusan_id = $upJurusan->id;
            $picket->save();
        } catch (UniqueConstraintViolationException) {
            $emailExists = User::query()->where('email', $validated['email'])->exists();

            throw ValidationException::withMessages([
                'email' => $emailExists
                    ? 'Email sudah digunakan oleh akun lain.'
                    : 'UP Jurusan ini sudah memiliki satu picket officer.',
            ])->redirectTo(route('admin-jurusan.picket-officer.create'));
        }

        return to_route('admin-jurusan.picket-officer.create')
            ->with('success', 'Akun picket officer berhasil dibuat.');
    }

    public function storeProduct(Request $request): RedirectResponse
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        $validated = $request->validate([
            'up_jurusan_id' => ['required', 'integer'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'min:3', 'max:120'],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
            'price' => ['required', 'integer', 'min:1', 'max:100000000'],
            'original_price' => [
                'nullable',
                'integer',
                'min:1',
                'max:100000000',
                'gt:price',
            ],
            'stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $upJurusan = UpJurusan::query()
            ->whereKey($validated['up_jurusan_id'])
            ->firstOrFail();
        abort_unless($upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        $image = $request->file('image');
        $imagePath = null;
        $newImagePath = null;

        if ($image instanceof UploadedFile) {
            $storedImage = $image->store('products', 'r2');
            $imagePath = $storedImage === false ? null : $storedImage;
            $newImagePath = $imagePath;
        }

        try {
            Product::query()->create([
                'seller_id' => null,
                'up_jurusan_id' => $upJurusan->id,
                'category_id' => $validated['category_id'],
                'name' => $validated['name'],
                'slug' => ProductSlug::unique($validated['name']),
                'description' => $validated['description'],
                'price' => $validated['price'],
                'original_price' => $validated['original_price'] ?? null,
                'stock' => $validated['stock'],
                'sales_method' => ProductSalesMethod::UpJurusan,
                'status' => ProductStatus::Approved,
                'image' => $imagePath,
            ]);
        } catch (\Throwable $exception) {
            // File sudah tersimpan sebelum insert; hapus agar tidak yatim.
            if ($newImagePath !== null && Storage::disk('r2')->delete($newImagePath) === false) {
                Log::warning('Failed to delete orphaned UP product image after failed store', [
                    'path' => $newImagePath,
                ]);
            }

            throw $exception;
        }

        return to_route('admin-jurusan.up-jurusan.index')
            ->with('success', 'Produk UP Jurusan berhasil dibuat.');
    }

    private function hasPicketOfficer(UpJurusan $upJurusan): bool
    {
        return User::query()
            ->where('role', UserRole::PicketOfficer)
            ->where('up_jurusan_id', $upJurusan->id)
            ->exists();
    }

    /**
     * @return array<int, array{day: string, revenue: int}>
     */
    private function revenueChart(UpJurusan $upJurusan): array
    {
        return ReportAggregationService::upRevenueChart((int) $upJurusan->id, 7);
    }

    /**
     * @param  array<int, array{day: string, revenue: int}>  $revenueChart
     * @return array{revenue_7_days: int, up_product_count: int, active_consignment_count: int, available_stock: int, picket_names: array<int, string>}
     */
    private function summary(UpJurusan $upJurusan, array $revenueChart): array
    {
        $activeConsignments = UpJurusanConsignment::query()
            ->where('up_jurusan_id', $upJurusan->id)
            ->whereIn('status', [
                UpJurusanConsignmentStatus::Approved,
                UpJurusanConsignmentStatus::Received,
                UpJurusanConsignmentStatus::Completed,
            ])
            ->get(['received_quantity', 'sold_quantity']);

        // Same visibility rule as the buyer catalog: only Approved +
        // ReadyStock UP products count toward the summary.
        $catalogProducts = Product::query()
            ->where('up_jurusan_id', $upJurusan->id)
            ->whereNull('seller_id')
            ->where('status', ProductStatus::Approved)
            ->where('fulfillment_type', ProductFulfillmentType::ReadyStock);

        return [
            'revenue_7_days' => (int) collect($revenueChart)->sum('revenue'),
            'up_product_count' => (clone $catalogProducts)->count(),
            'active_consignment_count' => $activeConsignments->count(),
            'available_stock' => (int) (clone $catalogProducts)->sum('stock')
                + (int) $activeConsignments->sum(fn (UpJurusanConsignment $consignment) => max(0, $consignment->received_quantity - $consignment->sold_quantity)),
            'picket_names' => $upJurusan->picketOfficers
                ->pluck('name')
                ->values()
                ->all(),
        ];
    }
}
