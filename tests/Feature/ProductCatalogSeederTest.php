<?php

use App\Models\Product;
use Database\Seeders\ProductCatalogSeeder;
use Database\Seeders\SchoolReferenceSeeder;
use Database\Seeders\TestingUserSeeder;

test('product catalog seeder gives every demo product its own photo', function () {
    $this->seed([
        SchoolReferenceSeeder::class,
        TestingUserSeeder::class,
        ProductCatalogSeeder::class,
    ]);

    $products = Product::query()->get();

    expect($products)->not->toBeEmpty();

    foreach ($products as $product) {
        expect($product->image)->toBe("/images/products/{$product->slug}.jpg")
            ->and(public_path($product->image))->toBeFile();
    }
});
