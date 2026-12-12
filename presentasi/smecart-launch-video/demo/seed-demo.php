<?php

/*
 * Demo catalogue for recording the launch video from the real app.
 *
 * Run only against the isolated `smecart_demo` database, after
 * `migrate:fresh` + SchoolReferenceSeeder + TestingUserSeeder:
 *
 *   php artisan tinker --execute="require 'presentasi/smecart-launch-video/demo/seed-demo.php';"
 *
 * Product photos are expected on the local "public" disk as
 * storage/app/public/products/demo-video-<slug>.png (rendered from the
 * ProductPhoto still in this video project).
 */

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Position;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

if (config('database.connections.mysql.database') !== 'smecart_demo') {
    throw new RuntimeException('Refusing to seed: this script only runs against the smecart_demo database.');
}

Model::unguarded(function (): void {
    $teacher = Position::query()->where('code', Position::TEACHER)->firstOrFail();

    $kantin = User::query()->where('email', 'seller@educart.test')->firstOrFail();
    $kantin->name = 'Kantin Bu Sri';
    $kantin->save();

    $koperasi = User::query()->updateOrCreate(
        ['email' => 'koperasi@demo.test'],
        [
            'name' => 'Koperasi Sekolah',
            'role' => UserRole::Seller,
            'password' => 'password',
            'position_id' => $teacher->id,
            'class_id' => null,
        ],
    );

    $buyer = User::query()->where('email', 'buyer@educart.test')->firstOrFail();
    $buyer->name = 'Raka Pratama';
    $buyer->save();

    $upRpl = UpJurusan::query()->where('name', 'UP RPL')->firstOrFail();

    foreach ([
        ['Alat Tulis', 'alat-tulis'],
        ['Makanan', 'makanan'],
        ['Minuman', 'minuman'],
        ['Merchandise', 'merchandise'],
    ] as [$name, $slug]) {
        Category::query()->updateOrCreate(['slug' => $slug], ['name' => $name]);
    }

    $products = [
        // [owner, category, name, slug, price, stock, description]
        [$kantin, 'minuman', 'Es Kopi Susu', 'es-kopi-susu', 8_000, 30, 'Kopi susu gula aren, dingin dan manisnya pas buat jam istirahat.'],
        [$kantin, 'makanan', 'Risol Mayo', 'risol-mayo', 3_000, 40, 'Risol isi mayo, telur, dan smoked beef. Digoreng tiap pagi.'],
        [$kantin, 'minuman', 'Es Teh Manis', 'es-teh-manis', 3_000, 50, 'Teh manis dingin, gelas besar.'],
        [$kantin, 'makanan', 'Mie Ayam', 'mie-ayam', 10_000, 20, 'Mie ayam porsi pas dengan pangsit dan sawi.'],
        [$koperasi, 'alat-tulis', 'Pulpen Gel Hitam', 'pulpen-gel-hitam', 4_500, 60, 'Pulpen gel hitam 0,5 mm untuk catatan harian.'],
        [$koperasi, 'alat-tulis', 'Buku Tulis 38 Lembar', 'buku-tulis', 5_000, 80, 'Buku tulis bergaris 38 lembar, sampul polos.'],
        [$upRpl, 'merchandise', 'Kaos RPL', 'kaos-rpl', 85_000, 15, 'Kaos jurusan RPL, katun combed 30s, sablon depan-belakang.'],
    ];

    foreach ($products as [$owner, $category, $name, $slug, $price, $stock, $description]) {
        $image = "products/demo-video-{$slug}.png";
        if (! Storage::disk('public')->exists($image)) {
            throw new RuntimeException("Missing demo photo {$image}");
        }

        $isUp = $owner instanceof UpJurusan;

        Product::query()->updateOrCreate(
            ['slug' => $slug],
            [
                'seller_id' => $isUp ? null : $owner->id,
                'up_jurusan_id' => $isUp ? $owner->id : null,
                'category_id' => Category::query()->where('slug', $category)->value('id'),
                'name' => $name,
                'description' => $description,
                'price' => $price,
                'stock' => $stock,
                'sales_method' => $isUp ? ProductSalesMethod::UpJurusan : ProductSalesMethod::SelfManaged,
                'fulfillment_type' => ProductFulfillmentType::ReadyStock,
                'status' => ProductStatus::Approved,
                'image' => $image,
            ],
        );
    }

    echo 'Demo catalogue ready: '.Product::query()->count()." products\n";
});
