<?php

use App\Enums\OrderItemStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\Notification;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\OrderItemCancellation;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * @param  array<string, int>  $variants  name => [price, stock]
 * @return array{0: Product, 1: array<string, ProductVariant>}
 */
function variantProduct(array $variants, array $attributes = []): array
{
    $product = Product::factory()->approved()->create([
        'name' => 'Hoodie SMK',
        'variant_label' => 'Ukuran',
        ...$attributes,
    ]);
    $models = [];

    foreach (array_values(array_keys($variants)) as $position => $name) {
        [$price, $stock] = $variants[$name];
        $models[$name] = ProductVariant::factory()->for($product)->create([
            'name' => $name,
            'price' => $price,
            'stock' => $stock,
            'position' => $position,
        ]);
    }

    $product->syncFromVariants();

    return [$product->fresh(), $models];
}

function variantBuyer(): User
{
    return User::factory()->create(['role' => UserRole::Buyer]);
}

test('seller creates a product with variants and the product mirrors cheapest price and total stock', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create();

    $this->actingAs($seller)
        ->post(route('seller.products.store'), [
            'name' => 'Hoodie SMK 1',
            'category_id' => $category->id,
            'description' => 'Hoodie resmi sekolah bahan fleece tebal.',
            'variant_label' => 'Ukuran',
            'variants' => [
                ['name' => 'S', 'sku' => 'HOD-S', 'price' => 140000, 'stock' => 6],
                ['name' => 'M', 'sku' => '', 'price' => 145000, 'stock' => 10],
                ['name' => 'L', 'price' => 150000, 'stock' => 8],
            ],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('seller.products.index'));

    $product = Product::query()->where('name', 'Hoodie SMK 1')->firstOrFail();

    expect($product->price)->toBe(140000)
        ->and($product->stock)->toBe(24)
        ->and($product->variant_label)->toBe('Ukuran')
        ->and($product->variants->pluck('name')->all())->toBe(['S', 'M', 'L'])
        ->and($product->variants->firstWhere('name', 'M')->sku)->toBeNull();
});

test('seller variant validation rejects duplicate names, missing price and a missing option label', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create();

    $this->actingAs($seller)
        ->post(route('seller.products.store'), [
            'name' => 'Hoodie SMK 1',
            'category_id' => $category->id,
            'description' => 'Hoodie resmi sekolah bahan fleece tebal.',
            'variants' => [
                ['name' => 'S', 'price' => 140000, 'stock' => 6],
                ['name' => 's', 'price' => '', 'stock' => 2],
            ],
        ])
        ->assertSessionHasErrors(['variant_label', 'variants.0.name', 'variants.1.price']);

    expect(Product::query()->count())->toBe(0);
});

test('seller edit can add, update and remove variants', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    [$product, $variants] = variantProduct(
        ['S' => [140000, 6], 'M' => [145000, 10]],
        ['seller_id' => $seller->id, 'status' => ProductStatus::Draft],
    );

    $this->actingAs($seller)
        ->put(route('seller.products.update', $product), [
            'name' => $product->name,
            'category_id' => $product->category_id,
            'description' => $product->description,
            'status' => ProductStatus::Draft->value,
            'variant_label' => 'Ukuran',
            'variants' => [
                ['id' => $variants['M']->id, 'name' => 'M', 'price' => 147000, 'stock' => 4],
                ['name' => 'XL', 'price' => 155000, 'stock' => 3],
            ],
        ])
        ->assertSessionHasNoErrors();

    $product->refresh();

    expect(ProductVariant::query()->find($variants['S']->id))->toBeNull()
        ->and($product->variants->pluck('name')->all())->toBe(['M', 'XL'])
        ->and($variants['M']->fresh()->price)->toBe(147000)
        ->and($product->price)->toBe(147000)
        ->and($product->stock)->toBe(7);
});

test('seller edit removing every variant turns the product back into a plain product', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    [$product] = variantProduct(
        ['S' => [140000, 6]],
        ['seller_id' => $seller->id, 'status' => ProductStatus::Draft],
    );

    $this->actingAs($seller)
        ->put(route('seller.products.update', $product), [
            'name' => $product->name,
            'category_id' => $product->category_id,
            'description' => $product->description,
            'price' => 99000,
            'status' => ProductStatus::Draft->value,
        ])
        ->assertSessionHasNoErrors();

    $product->refresh();

    expect($product->variants)->toBeEmpty()
        ->and($product->variant_label)->toBeNull()
        ->and($product->price)->toBe(99000);
});

test('product detail exposes variant options with their own price and stock', function () {
    [$product] = variantProduct(['S' => [140000, 0], 'M' => [145000, 10]]);

    $this->actingAs(variantBuyer())
        ->get(route('catalog.show', $product))
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/show')
            ->where('product.variant_label', 'Ukuran')
            ->has('product.variants', 2)
            ->where('product.variants.0.name', 'S')
            ->where('product.variants.0.stock', 0)
            ->where('product.variants.1.price', 145000)
            ->where('product.variants.1.stock', 10));
});

test('buyer adds a variant to the cart and each variant is its own cart line', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 6], 'M' => [145000, 10]]);

    $this->actingAs($buyer)
        ->post(route('cart.items.store', $product), ['quantity' => 2, 'variant_id' => $variants['M']->id])
        ->assertSessionHasNoErrors();
    $this->post(route('cart.items.store', $product), ['quantity' => 1, 'variant_id' => $variants['M']->id])
        ->assertSessionHasNoErrors();
    $this->post(route('cart.items.store', $product), ['quantity' => 1, 'variant_id' => $variants['S']->id])
        ->assertSessionHasNoErrors();

    expect(CartItem::query()->where('product_variant_id', $variants['M']->id)->value('quantity'))->toBe(3)
        ->and(CartItem::query()->where('product_variant_id', $variants['S']->id)->value('quantity'))->toBe(1);

    $this->get(route('cart.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('cart/index')
            ->has('items', 2)
            ->where('summary.total_price', 3 * 145000 + 140000));
});

test('cart requires a variant for a variant product and rejects a variant of another product', function () {
    $buyer = variantBuyer();
    [$product] = variantProduct(['S' => [140000, 6]]);
    [, $otherVariants] = variantProduct(['L' => [90000, 6]], ['name' => 'Kaos Olahraga']);

    $this->actingAs($buyer)
        ->post(route('cart.items.store', $product), ['quantity' => 1])
        ->assertSessionHasErrors('variant_id');

    $this->post(route('cart.items.store', $product), ['quantity' => 1, 'variant_id' => $otherVariants['L']->id])
        ->assertSessionHasErrors('variant_id');

    expect(CartItem::query()->count())->toBe(0);
});

test('cart rejects more than the chosen variant stock', function () {
    [$product, $variants] = variantProduct(['S' => [140000, 2], 'M' => [145000, 10]]);

    $this->actingAs(variantBuyer())
        ->post(route('cart.items.store', $product), ['quantity' => 3, 'variant_id' => $variants['S']->id])
        ->assertSessionHasErrors('quantity');
});

test('checkout decrements the stock of the purchased variant only and snapshots its name and price', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 6], 'M' => [145000, 10]]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['M']->id,
        'quantity' => 2,
    ]);

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasNoErrors();

    $item = OrderItem::query()->sole();

    expect($item->product_variant_id)->toBe($variants['M']->id)
        ->and($item->variant_name)->toBe('M')
        ->and($item->price)->toBe(145000)
        ->and($item->subtotal)->toBe(290000)
        ->and($item->order->total_price)->toBe(290000)
        ->and($variants['M']->fresh()->stock)->toBe(8)
        ->and($variants['S']->fresh()->stock)->toBe(6)
        ->and($product->fresh()->stock)->toBe(14)
        ->and(CartItem::query()->count())->toBe(0);
});

test('checkout rejects a variant that is out of stock and keeps everything untouched', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 1], 'M' => [145000, 10]]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['S']->id,
        'quantity' => 2,
    ]);

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasErrors('cart');

    expect(OrderItem::query()->count())->toBe(0)
        ->and($variants['S']->fresh()->stock)->toBe(1)
        ->and($product->fresh()->stock)->toBe(11);
});

test('checkout rejects a legacy cart line without a variant once the product has variants', function () {
    $buyer = variantBuyer();
    [$product] = variantProduct(['S' => [140000, 5]]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'quantity' => 1,
    ]);

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasErrors('cart');

    $this->get(route('cart.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('items.0.is_valid', false)
            ->where('summary.has_invalid_items', true));
});

test('buy now checkout uses the chosen variant and rejects a variant of another product', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 5]]);
    [, $otherVariants] = variantProduct(['L' => [90000, 6]], ['name' => 'Kaos Olahraga']);

    $this->actingAs($buyer)
        ->post(route('checkout'), [
            'buy_now_product_id' => $product->id,
            'buy_now_quantity' => 1,
            'buy_now_variant_id' => $otherVariants['L']->id,
        ])
        ->assertSessionHasErrors('cart');

    $this->post(route('checkout'), [
        'buy_now_product_id' => $product->id,
        'buy_now_quantity' => 1,
        'buy_now_variant_id' => $variants['S']->id,
    ])->assertSessionHasNoErrors();

    expect(OrderItem::query()->sole()->variant_name)->toBe('S')
        ->and($variants['S']->fresh()->stock)->toBe(4);
});

test('cancelling a variant order item returns the stock to that variant', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 6], 'M' => [145000, 10]]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['S']->id,
        'quantity' => 4,
    ]);
    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasNoErrors();

    OrderItemCancellation::cancelItem(OrderItem::query()->sole(), $buyer, 'Salah ukuran', asBuyer: true);

    expect(OrderItem::query()->sole()->status)->toBe(OrderItemStatus::Cancelled)
        ->and($variants['S']->fresh()->stock)->toBe(6)
        ->and($variants['M']->fresh()->stock)->toBe(10)
        ->and($product->fresh()->stock)->toBe(16);
});

test('products without variants keep checking out exactly as before', function () {
    $buyer = variantBuyer();
    $product = Product::factory()->approved()->create(['price' => 5000, 'stock' => 10]);

    $this->actingAs($buyer)
        ->post(route('cart.items.store', $product), ['quantity' => 2])
        ->assertSessionHasNoErrors();
    $this->post(route('checkout'))->assertSessionHasNoErrors();

    $item = OrderItem::query()->sole();

    expect($item->product_variant_id)->toBeNull()
        ->and($item->variant_name)->toBeNull()
        ->and($item->price)->toBe(5000)
        ->and($product->fresh()->stock)->toBe(8);

    $this->post(route('cart.items.store', $product), ['quantity' => 1, 'variant_id' => 999])
        ->assertSessionHasErrors('variant_id');
});

test('buyer and seller order pages show the purchased variant', function () {
    $buyer = variantBuyer();
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    [$product, $variants] = variantProduct(['M' => [145000, 10]], ['seller_id' => $seller->id]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['M']->id,
        'quantity' => 1,
    ]);
    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasNoErrors();
    $item = OrderItem::query()->sole();

    $this->get(route('orders.show', $item->order_id))
        ->assertInertia(fn (Assert $page) => $page->where('order.items.0.variant_name', 'M'));

    $this->actingAs($seller)
        ->get(route('seller.orders.show', $item))
        ->assertInertia(fn (Assert $page) => $page->where('orderItem.variant_name', 'M'));
});

test('seller inventory lists stock per variant and updates one variant', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    [$product, $variants] = variantProduct(['S' => [140000, 2], 'M' => [145000, 10]], ['seller_id' => $seller->id]);

    $this->actingAs($seller)
        ->get(route('seller.inventory.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.variants.0.name', 'S')
            ->where('products.data.0.variants.0.is_low_stock', true)
            ->where('products.data.0.stock', 12));

    $this->patch(route('seller.inventory.variants.update', [$product, $variants['S']]), ['stock' => 7])
        ->assertSessionHasNoErrors();

    expect($variants['S']->fresh()->stock)->toBe(7)
        ->and($product->fresh()->stock)->toBe(17);

    $this->patch(route('seller.inventory.update', $product), ['stock' => 3])
        ->assertSessionHasErrors('stock');
});

test('seller can not update a variant of another product through inventory', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    [$product] = variantProduct(['S' => [140000, 2]], ['seller_id' => $seller->id]);
    [, $other] = variantProduct(['L' => [90000, 6]], ['seller_id' => $seller->id, 'name' => 'Kaos']);

    $this->actingAs($seller)
        ->patch(route('seller.inventory.variants.update', [$product, $other['L']]), ['stock' => 7])
        ->assertNotFound();
});

test('consignment product with variants requests one consignment per variant', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create();
    $up = UpJurusan::factory()->create();

    $this->actingAs($seller)
        ->post(route('seller.products.store'), [
            'name' => 'Kaos Jurusan',
            'category_id' => $category->id,
            'description' => 'Kaos jurusan untuk kegiatan praktik.',
            'sales_method' => ProductSalesMethod::UpJurusan->value,
            'up_jurusan_id' => $up->id,
            'variant_label' => 'Ukuran',
            'variants' => [
                ['name' => 'M', 'price' => 80000, 'stock' => 5],
                ['name' => 'L', 'price' => 85000, 'stock' => 3],
            ],
        ])
        ->assertSessionHasNoErrors();

    $product = Product::query()->where('name', 'Kaos Jurusan')->firstOrFail();
    $consignments = UpJurusanConsignment::query()->with('variant')->orderBy('id')->get();

    expect($product->stock)->toBe(0)
        ->and($consignments)->toHaveCount(2)
        ->and($consignments->map(fn ($c) => [$c->variant->name, $c->requested_quantity, $c->status])->all())
        ->toBe([
            ['M', 5, UpJurusanConsignmentStatus::PendingApproval],
            ['L', 3, UpJurusanConsignmentStatus::PendingApproval],
        ]);
});

/**
 * @return array{0: Product, 1: array<string, ProductVariant>, 2: array<string, UpJurusanConsignment>, 3: UpJurusan, 4: User}
 */
function receivedVariantConsignments(): array
{
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $up = UpJurusan::factory()->create();
    [$product, $variants] = variantProduct(
        ['M' => [80000, 0], 'L' => [85000, 0]],
        ['seller_id' => $seller->id, 'sales_method' => ProductSalesMethod::UpJurusan, 'name' => 'Kaos Jurusan'],
    );
    $consignments = [];

    foreach ($variants as $name => $variant) {
        $consignments[$name] = UpJurusanConsignment::factory()->create([
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'up_jurusan_id' => $up->id,
            'requested_quantity' => 5,
            'received_quantity' => 5,
            'sold_quantity' => 0,
            'commission_rate' => 10,
            'status' => UpJurusanConsignmentStatus::Received,
        ]);
    }

    return [$product, $variants, $consignments, $up, $seller];
}

test('online checkout of a consigned variant sells from that variant consignment at the variant price', function () {
    [$product, $variants, $consignments, $up] = receivedVariantConsignments();
    $buyer = variantBuyer();
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['L']->id,
        'quantity' => 2,
    ]);

    expect($variants['L']->availableStock())->toBe(5);

    $this->actingAs($buyer)
        ->post(route('checkout'), ['pickup_up_jurusan_id' => $up->id])
        ->assertSessionHasNoErrors();

    $item = OrderItem::query()->sole();

    expect($consignments['L']->fresh()->sold_quantity)->toBe(2)
        ->and($consignments['M']->fresh()->sold_quantity)->toBe(0)
        ->and($item->price)->toBe(85000)
        ->and($item->variant_name)->toBe('L');

    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignments['L']->id,
        'type' => 'out',
        'quantity' => 2,
        'unit_price' => 85000,
    ]);

    OrderItemCancellation::cancelItem($item, $buyer, 'Salah ukuran', asBuyer: true);

    expect($consignments['L']->fresh()->sold_quantity)->toBe(0);
});

test('online checkout of a consigned variant fails when that variant is sold out at the UP', function () {
    [$product, $variants, $consignments] = receivedVariantConsignments();
    $consignments['L']->update(['sold_quantity' => 5, 'status' => UpJurusanConsignmentStatus::Completed]);
    $buyer = variantBuyer();
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['L']->id,
        'quantity' => 1,
    ]);

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasErrors('cart');

    expect($consignments['M']->fresh()->sold_quantity)->toBe(0);
});

test('pos lists each consigned variant and sells it at the variant price', function () {
    [, , $consignments, $up] = receivedVariantConsignments();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $up->id,
    ]);

    $this->actingAs($picket)
        ->get(route('picket.pos'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('pos_products', fn ($products) => collect($products)
                ->pluck('product_name')
                ->sort()
                ->values()
                ->all() === ['Kaos Jurusan · L', 'Kaos Jurusan · M']));

    $this->post(route('picket.up-jurusan.sales.store'), [
        'items' => [
            ['id' => $consignments['L']->id, 'source' => 'consignment', 'quantity' => 2],
        ],
    ])->assertSessionHasNoErrors();

    expect($consignments['L']->fresh()->sold_quantity)->toBe(2);

    $this->assertDatabaseHas('up_jurusan_pos_sales', ['total_amount' => 170000]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignments['L']->id,
        'unit_price' => 85000,
        'gross_amount' => 170000,
    ]);
});

test('a consigned variant can not be removed nor repriced while its consignment is active', function () {
    [$product, $variants, , , $seller] = receivedVariantConsignments();
    $product->update(['status' => ProductStatus::Draft]);
    $payload = [
        'name' => $product->name,
        'category_id' => $product->category_id,
        'description' => $product->description,
        'status' => ProductStatus::Draft->value,
        'variant_label' => 'Ukuran',
    ];

    $this->actingAs($seller)
        ->put(route('seller.products.update', $product), [
            ...$payload,
            'variants' => [['id' => $variants['M']->id, 'name' => 'M', 'price' => 80000, 'stock' => 0]],
        ])
        ->assertSessionHasErrors('variants');

    $this->put(route('seller.products.update', $product), [
        ...$payload,
        'variants' => [
            ['id' => $variants['M']->id, 'name' => 'M', 'price' => 90000, 'stock' => 0],
            ['id' => $variants['L']->id, 'name' => 'L', 'price' => 85000, 'stock' => 0],
        ],
    ])->assertSessionHasErrors('variants.0.price');

    expect($variants['M']->fresh()->price)->toBe(80000)
        ->and(ProductVariant::query()->count())->toBe(2);
});

test('admin moderation shows the variants of a pending product', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    [$product] = variantProduct(['S' => [140000, 6], 'M' => [145000, 2]], ['status' => ProductStatus::Pending]);

    $this->actingAs($admin)
        ->get(route('admin.products.moderation.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/products/moderation')
            ->where('products.data.0.id', $product->id)
            ->where('products.data.0.variant_label', 'Ukuran')
            ->where('products.data.0.price', 140000)
            ->has('products.data.0.variants', 2)
            ->where('products.data.0.variants.1.name', 'M')
            ->where('products.data.0.variants.1.price', 145000)
            ->where('products.data.0.variants.1.stock', 2));
});

test('checkout raises a low stock notification for the variant that ran low', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 6], 'M' => [145000, 20]]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['S']->id,
        'quantity' => 2,
    ]);

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasNoErrors();

    $notification = Notification::query()
        ->where('user_id', $product->seller_id)
        ->where('key', "seller-stock-low:{$product->id}:{$variants['S']->id}")
        ->sole();

    expect($notification->title)->toBe('Hoodie SMK · S stok menipis!')
        ->and($notification->description)->toBe('Sisa stok hanya 4 unit')
        ->and(Notification::query()->where('key', "seller-stock-low:{$product->id}")->exists())->toBeFalse();
});

test('checkout of a variant that still has plenty of stock raises no low stock notification', function () {
    $buyer = variantBuyer();
    [$product, $variants] = variantProduct(['S' => [140000, 2], 'M' => [145000, 20]]);
    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'product_variant_id' => $variants['M']->id,
        'quantity' => 1,
    ]);

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasNoErrors();

    expect(Notification::query()->where('key', 'like', "seller-stock-low:{$product->id}%")->exists())->toBeFalse();
});

test('inventory counts a product as low stock when one of its variants runs low', function () {
    [$product, $variants] = variantProduct(['S' => [140000, 2], 'M' => [145000, 20]]);
    Product::factory()->approved()->for($product->seller, 'seller')->create(['stock' => 50]);

    $this->actingAs($product->seller)
        ->get(route('seller.inventory.index', ['stock' => 'low']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 1)
            ->where('products.data.0.id', $product->id)
            ->where('summary.low_stock', 1)
            ->where('restock.0.id', $product->id)
            ->where('restock.0.variant_name', 'S')
            ->where('restock.0.stock', 2)
            ->where('restock.0.suggested', 8));
});

/**
 * @return array{0: Product, 1: array<string, ProductVariant>, 2: UpJurusan}
 */
function upOwnedVariantProduct(): array
{
    $up = UpJurusan::factory()->create();
    [$product, $variants] = variantProduct(['S' => [70000, 3], 'M' => [75000, 5]], [
        'name' => 'Kaos UP',
        'seller_id' => null,
        'up_jurusan_id' => $up->id,
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);

    return [$product, $variants, $up];
}

test('pos lists each variant of a UP-owned product and sells it from that variant', function () {
    [$product, $variants, $up] = upOwnedVariantProduct();
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => $up->id]);

    $this->actingAs($picket)
        ->get(route('picket.pos'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('pos_products', 2)
            ->where('pos_products.0.key', "product:{$product->id}:{$variants['S']->id}")
            ->where('pos_products.0.product_name', 'Kaos UP · S')
            ->where('pos_products.1.variant_id', $variants['M']->id)
            ->where('pos_products.1.price', 75000)
            ->where('pos_products.1.available_quantity', 5));

    $this->post(route('picket.up-jurusan.sales.store'), [
        'items' => [
            ['id' => $product->id, 'source' => 'product', 'variant_id' => $variants['M']->id, 'quantity' => 2],
        ],
    ])->assertSessionHasNoErrors();

    expect($variants['M']->fresh()->stock)->toBe(3)
        ->and($variants['S']->fresh()->stock)->toBe(3)
        ->and($product->fresh()->stock)->toBe(6);

    $movement = UpJurusanStockMovement::query()->sole();

    expect($movement->product_variant_id)->toBe($variants['M']->id)
        ->and($movement->unit_price)->toBe(75000)
        ->and($movement->gross_amount)->toBe(150000)
        ->and($movement->displayName())->toBe('Kaos UP · M');

    $this->get(route('picket.pos.receipt', $movement->up_jurusan_pos_sale_id))
        ->assertInertia(fn (Assert $page) => $page
            ->where('sale.items.0.product_name', 'Kaos UP · M'));
});

test('pos rejects a UP-owned variant sale without a variant or above that variant stock', function () {
    [$product, $variants, $up] = upOwnedVariantProduct();
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => $up->id]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.sales.store'), [
            'items' => [['id' => $product->id, 'source' => 'product', 'quantity' => 1]],
        ])
        ->assertSessionHasErrors('items');

    $this->post(route('picket.up-jurusan.sales.store'), [
        'items' => [
            ['id' => $product->id, 'source' => 'product', 'variant_id' => $variants['S']->id, 'quantity' => 4],
        ],
    ])->assertSessionHasErrors('quantity');

    expect($variants['S']->fresh()->stock)->toBe(3)
        ->and(UpJurusanStockMovement::query()->exists())->toBeFalse();
});

test('cancelling one variant of a UP-owned product reverses only that variant', function () {
    $buyer = variantBuyer();
    [$product, $variants] = upOwnedVariantProduct();

    foreach (['S' => 2, 'M' => 1] as $name => $quantity) {
        CartItem::query()->create([
            'user_id' => $buyer->id,
            'product_id' => $product->id,
            'product_variant_id' => $variants[$name]->id,
            'quantity' => $quantity,
        ]);
    }

    $this->actingAs($buyer)->post(route('checkout'))->assertSessionHasNoErrors();

    expect($variants['S']->fresh()->stock)->toBe(1)
        ->and($variants['M']->fresh()->stock)->toBe(4)
        ->and(UpJurusanStockMovement::query()->where('type', 'out')->pluck('product_variant_id')->sort()->values()->all())
        ->toBe([$variants['S']->id, $variants['M']->id]);

    $smallItem = OrderItem::query()->where('product_variant_id', $variants['S']->id)->sole();
    OrderItemCancellation::cancelItem($smallItem, $buyer, 'Salah ukuran', asBuyer: true);

    $reverse = UpJurusanStockMovement::query()->where('type', 'in')->sole();

    expect($reverse->product_variant_id)->toBe($variants['S']->id)
        ->and($reverse->quantity)->toBe(2)
        ->and($variants['S']->fresh()->stock)->toBe(3)
        ->and($variants['M']->fresh()->stock)->toBe(4)
        ->and($product->fresh()->stock)->toBe(7);
});

test('seller can name the option and variants freely and must add at least one variant', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create();
    $base = [
        'category_id' => $category->id,
        'description' => 'Sepatu olahraga sekolah dengan sol karet.',
    ];

    $this->actingAs($seller)
        ->post(route('seller.products.store'), [
            ...$base,
            'name' => 'Sepatu Sekolah',
            'variant_label' => 'Ukuran Sepatu',
            'variants' => [
                ['name' => '38', 'price' => 180000, 'stock' => 4],
                ['name' => 'Edisi Hitam Polos', 'price' => 195000, 'stock' => 2],
            ],
        ])
        ->assertSessionHasNoErrors();

    $product = Product::query()->where('name', 'Sepatu Sekolah')->sole();

    expect($product->variant_label)->toBe('Ukuran Sepatu')
        ->and($product->variants->pluck('name')->all())->toBe(['38', 'Edisi Hitam Polos']);

    $this->post(route('seller.products.store'), [
        ...$base,
        'name' => 'Sepatu Tanpa Varian',
        'variant_label' => 'Ukuran',
    ])->assertSessionHasErrors(['variants' => 'Tambahkan minimal satu varian, atau matikan pilihan varian.']);
});
