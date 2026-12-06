<?php

use App\Enums\OrderItemStatus;
use App\Enums\ProductFulfillmentType;
use App\Enums\ProductStatus;
use App\Enums\ReviewStatus;
use App\Enums\SanctionStatus;
use App\Enums\SanctionType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\Sanction;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Routing\RouteCollection;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

test('dedicated search page renders matching visible products and hides unapproved or out of stock items', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Koperasi Jaya']);
    $suspendedSeller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Seller Suspended']);
    $category = Category::factory()->create(['name' => 'Seragam', 'slug' => 'seragam']);

    Sanction::query()->create([
        'user_id' => $suspendedSeller->id,
        'issued_by' => $admin->id,
        'type' => SanctionType::PermanentBan->value,
        'status' => SanctionStatus::Active->value,
        'reason' => 'Pelanggaran',
        'starts_at' => now()->subMinute(),
    ]);

    Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Seragam Batik Sekolah',
        'stock' => 5,
    ]);
    Product::factory()->for($seller, 'seller')->for($category)->create([
        'name' => 'Seragam Pending',
        'status' => ProductStatus::Pending,
        'stock' => 5,
    ]);
    Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Seragam Habis',
        'stock' => 0,
    ]);
    Product::factory()->for($suspendedSeller, 'seller')->for($category)->approved()->create([
        'name' => 'Seragam Suspended',
        'stock' => 5,
    ]);

    $this->get(route('search.index', ['q' => 'Seragam']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('search/index')
            ->where('filters.q', 'Seragam')
            ->has('products.data', 1)
            ->where('products.data.0.name', 'Seragam Batik Sekolah'),
        );
});

test('search page filters by category, price range, fulfillment, rating, and discount', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $stationery = Category::factory()->create(['name' => 'Alat Tulis', 'slug' => 'alat-tulis']);
    $food = Category::factory()->create(['name' => 'Kantin', 'slug' => 'kantin']);

    $target = Product::factory()->for($seller, 'seller')->for($stationery)->approved()->create([
        'name' => 'Paket Gambar Teknik',
        'price' => 25_000,
        'original_price' => 35_000,
        'fulfillment_type' => ProductFulfillmentType::PreOrder,
        'pre_order_estimate_days' => 3,
        'stock' => 0,
    ]);
    Review::query()->create([
        'product_id' => $target->id,
        'user_id' => $buyer->id,
        'rating' => 5,
        'status' => ReviewStatus::Approved,
        'comment' => 'Mantap!',
    ]);

    // Excluded by unapproved review (pending review should not qualify for min_rating=4)
    $pendingReviewed = Product::factory()->for($seller, 'seller')->for($stationery)->approved()->create([
        'name' => 'Paket Gambar Pemula',
        'price' => 22_000,
        'original_price' => 30_000,
        'fulfillment_type' => ProductFulfillmentType::PreOrder,
        'pre_order_estimate_days' => 2,
        'stock' => 0,
    ]);
    Review::query()->create([
        'product_id' => $pendingReviewed->id,
        'user_id' => $buyer->id,
        'rating' => 5,
        'status' => ReviewStatus::Pending,
        'comment' => 'Belum disetujui',
    ]);

    // Wrong category / non-discount / ready stock
    Product::factory()->for($seller, 'seller')->for($food)->approved()->create([
        'name' => 'Paket Snack',
        'price' => 15_000,
        'original_price' => null,
        'fulfillment_type' => ProductFulfillmentType::ReadyStock,
        'stock' => 10,
    ]);

    // Reversed min/max price (30000..20000) is auto-swapped gracefully
    $this->get(route('search.index', [
        'q' => 'Paket',
        'category' => 'alat-tulis',
        'min_price' => 30_000,
        'max_price' => 20_000,
        'fulfillment' => ProductFulfillmentType::PreOrder->value,
        'min_rating' => 4,
        'discount' => 1,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('search/index')
            ->where('filters.min_price', '20000')
            ->where('filters.max_price', '30000')
            ->has('products.data', 1)
            ->where('products.data.0.id', $target->id),
        );
});

test('search page sorts by relevance, price, best selling, latest, and rating', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $category = Category::factory()->create(['name' => 'ATK', 'slug' => 'atk']);

    $cheapDescMatch = Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Buku Catatan Saku',
        'description' => 'Cocok untuk pulpen gel',
        'price' => 5_000,
        'stock' => 10,
        'created_at' => now()->subDays(2),
    ]);
    $prefixMatch = Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Pulpen Gel Biru',
        'description' => 'Tinta halus',
        'price' => 12_000,
        'stock' => 10,
        'created_at' => now()->subDay(),
    ]);
    $expensiveLatest = Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Spidol Pulpen Papan',
        'description' => 'Warna pekat',
        'price' => 20_000,
        'stock' => 10,
        'created_at' => now(),
    ]);

    $order = Order::factory()->for($buyer)->create();
    OrderItem::factory()->for($order)->for($cheapDescMatch)->create([
        'quantity' => 10,
        'status' => OrderItemStatus::Completed,
    ]);
    OrderItem::factory()->for($order)->for($prefixMatch)->create([
        'quantity' => 2,
        'status' => OrderItemStatus::Completed,
    ]);

    Review::query()->create([
        'product_id' => $expensiveLatest->id,
        'user_id' => $buyer->id,
        'rating' => 5,
        'status' => ReviewStatus::Approved,
    ]);
    Review::query()->create([
        'product_id' => $prefixMatch->id,
        'user_id' => $buyer->id,
        'rating' => 3,
        'status' => ReviewStatus::Approved,
    ]);

    // Relevance: prefix match "Pulpen Gel Biru" comes first
    $this->get(route('search.index', ['q' => 'Pulpen', 'sort' => 'relevance']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.id', $prefixMatch->id),
        );

    // Price ascending
    $this->get(route('search.index', ['q' => 'Pulpen', 'sort' => 'price_asc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.id', $cheapDescMatch->id)
            ->where('products.data.2.id', $expensiveLatest->id),
        );

    // Price descending
    $this->get(route('search.index', ['q' => 'Pulpen', 'sort' => 'price_desc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.id', $expensiveLatest->id),
        );

    // Best selling
    $this->get(route('search.index', ['q' => 'Pulpen', 'sort' => 'best_selling']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.id', $cheapDescMatch->id),
        );

    // Rating desc
    $this->get(route('search.index', ['q' => 'Pulpen', 'sort' => 'rating_desc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.id', $expensiveLatest->id),
        );

    // Latest
    $this->get(route('search.index', ['q' => 'Pulpen', 'sort' => 'latest']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.id', $expensiveLatest->id),
        );
});

test('empty search results provide recommended popular products', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create();

    $popular = Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Tas Sekolah Kanvas',
        'stock' => 7,
    ]);

    $this->get(route('search.index', ['q' => 'BarangYangTidakAdaXYZ']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('search/index')
            ->has('products.data', 0)
            ->has('recommendedProducts', 1)
            ->where('recommendedProducts.0.id', $popular->id),
        );
});

test('search suggestions endpoint returns popular items on empty query and live matches when typing', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create(['name' => 'Elektronika', 'slug' => 'elektronika']);
    $otherCategory = Category::factory()->create(['name' => 'Seragam', 'slug' => 'seragam']);

    Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Arduino Uno Kit',
        'stock' => 5,
    ]);
    Product::factory()->for($seller, 'seller')->for($category)->create([
        'name' => 'Arduino Draft',
        'status' => ProductStatus::Draft,
        'stock' => 5,
    ]);
    Product::factory()->for($seller, 'seller')->for($otherCategory)->approved()->create([
        'name' => 'Kaos Olahraga',
        'stock' => 5,
    ]);

    // Empty query -> popular categories & trending products
    $this->getJson(route('search.suggestions'))
        ->assertOk()
        ->assertJsonStructure([
            'query',
            'keywords',
            'categories',
            'products',
            'popular_categories',
            'trending_products',
        ])
        ->assertJsonCount(2, 'popular_categories')
        ->assertJsonCount(2, 'trending_products');

    // Typing "ard" -> matches Arduino Uno Kit, excludes Arduino Draft
    $this->getJson(route('search.suggestions', ['q' => 'ard']))
        ->assertOk()
        ->assertJson([
            'query' => 'ard',
            'keywords' => ['Arduino Uno Kit'],
        ])
        ->assertJsonCount(1, 'products');

    // Matching category "Elek"
    $this->getJson(route('search.suggestions', ['q' => 'Elek']))
        ->assertOk()
        ->assertJsonCount(1, 'categories')
        ->assertJsonPath('categories.0.slug', 'elektronika');
});

test('search suggestions endpoint is throttled at 60 requests per minute', function () {
    /** @var RouteCollection $routes */
    $routes = Route::getRoutes();
    $route = $routes->getByName('search.suggestions');

    expect($route)->not->toBeNull()
        ->and($route->middleware())->toContain('throttle:search-suggestions');

    $limits = RateLimiter::limiter('search-suggestions')(request());
    $limits = is_iterable($limits) ? $limits : [$limits];

    /** @var Limit $limit */
    foreach ($limits as $limit) {
        expect($limit->maxAttempts)->toBe(60)
            ->and($limit->decaySeconds)->toBe(60);
    }
});

test('dedicated mobile search input page renders with initial query, popular categories, and trending products', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create(['name' => 'Alat Praktik', 'slug' => 'alat-praktik']);

    Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'name' => 'Solder Listrik',
        'stock' => 6,
    ]);
    Product::factory()->for($seller, 'seller')->for($category)->create([
        'name' => 'Solder Draft',
        'status' => ProductStatus::Draft,
        'stock' => 6,
    ]);

    $this->get(route('search.input', ['q' => 'Solder']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('search/input')
            ->where('initialQuery', 'Solder')
            ->has('popularCategories', 1)
            ->where('popularCategories.0.slug', 'alat-praktik')
            ->has('trendingProducts', 1)
            ->where('trendingProducts.0.name', 'Solder Listrik'),
        );
});
