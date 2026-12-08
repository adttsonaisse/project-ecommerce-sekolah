<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProductVariant>
 */
class ProductVariantFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'product_id' => Product::factory(),
            'name' => fake()->unique()->bothify('Varian ##??'),
            'sku' => null,
            'price' => fake()->numberBetween(5_000, 250_000),
            'stock' => fake()->numberBetween(1, 30),
            'position' => 0,
        ];
    }
}
