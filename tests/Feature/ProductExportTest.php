<?php

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use Illuminate\Testing\TestResponse;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;

function parseExportedProductSpreadsheet(TestResponse $response): Spreadsheet
{
    $tempPath = tempnam(sys_get_temp_dir(), 'educart_export_');
    $xlsxPath = $tempPath.'.xlsx';
    @unlink($tempPath);

    file_put_contents($xlsxPath, $response->streamedContent());

    try {
        return IOFactory::load($xlsxPath);
    } finally {
        @unlink($xlsxPath);
    }
}

test('seller exports only their own products including consignment real stock', function () {
    $category = Category::factory()->create(['name' => 'Alat Tulis', 'slug' => 'alat-tulis']);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Toko Andi']);
    $otherSeller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Toko Budi']);
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);

    $selfProduct = Product::factory()->create([
        'seller_id' => $seller->id,
        'category_id' => $category->id,
        'name' => 'Buku Catatan A5',
        'slug' => 'buku-catatan-a5',
        'price' => 18000,
        'original_price' => 22000,
        'stock' => 25,
        'description' => 'Buku tulis bergaris rapi.',
        'sales_method' => ProductSalesMethod::SelfManaged,
        'fulfillment_type' => ProductFulfillmentType::ReadyStock,
        'status' => ProductStatus::Approved,
    ]);

    $consignmentProduct = Product::factory()->create([
        'seller_id' => $seller->id,
        'up_jurusan_id' => $upJurusan->id,
        'category_id' => $category->id,
        'name' => 'Kaos Praktik RPL',
        'slug' => 'kaos-praktik-rpl',
        'price' => 85000,
        'original_price' => null,
        'stock' => 0,
        'description' => 'Titip jual di UP Jurusan.',
        'sales_method' => ProductSalesMethod::UpJurusan,
        'fulfillment_type' => ProductFulfillmentType::ReadyStock,
        'status' => ProductStatus::Approved,
    ]);

    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $consignmentProduct->id,
        'up_jurusan_id' => $upJurusan->id,
        'requested_quantity' => 20,
        'received_quantity' => 15,
        'sold_quantity' => 4,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);

    Product::factory()->create([
        'seller_id' => $otherSeller->id,
        'category_id' => $category->id,
        'name' => 'Produk Toko Lain',
    ]);

    $response = $this->actingAs($seller)
        ->get(route('seller.products.export'));

    $response->assertSuccessful();
    expect($response->headers->get('content-disposition'))
        ->toContain('export-produk-seller-');

    $spreadsheet = parseExportedProductSpreadsheet($response);
    $sheet = $spreadsheet->getActiveSheet();
    $rows = $sheet->toArray(null, false, false, false);

    expect($sheet->getTitle())->toBe('Produk Toko')
        ->and($rows)->toHaveCount(3)
        ->and($rows[0])->toBe([
            'nama_produk',
            'kategori',
            'harga',
            'harga_coret',
            'stok',
            'deskripsi',
            'tipe',
            'estimasi_po_hari',
            'status',
            'slug',
            'dibuat_pada',
        ]);

    $bySlug = collect(array_slice($rows, 1))->keyBy(fn (array $row): string => (string) $row[9]);

    expect($bySlug->has($selfProduct->slug))->toBeTrue()
        ->and($bySlug->get($selfProduct->slug)[0])->toBe('Buku Catatan A5')
        ->and($bySlug->get($selfProduct->slug)[1])->toBe('Alat Tulis')
        ->and((int) $bySlug->get($selfProduct->slug)[2])->toBe(18000)
        ->and((int) $bySlug->get($selfProduct->slug)[3])->toBe(22000)
        ->and((int) $bySlug->get($selfProduct->slug)[4])->toBe(25)
        ->and($bySlug->get($selfProduct->slug)[8])->toBe(ProductStatus::Approved->label());

    expect($bySlug->has($consignmentProduct->slug))->toBeTrue()
        ->and((int) $bySlug->get($consignmentProduct->slug)[4])->toBe(11);
});

test('seller product export respects active query filters', function () {
    $catA = Category::factory()->create(['name' => 'Elektronik', 'slug' => 'elektronik']);
    $catB = Category::factory()->create(['name' => 'Pakaian', 'slug' => 'pakaian']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    Product::factory()->create([
        'seller_id' => $seller->id,
        'category_id' => $catA->id,
        'name' => 'Kabel USB-C Pro',
        'status' => ProductStatus::Approved,
        'stock' => 3,
    ]);

    Product::factory()->create([
        'seller_id' => $seller->id,
        'category_id' => $catA->id,
        'name' => 'Mouse Wireless',
        'status' => ProductStatus::Draft,
        'stock' => 20,
    ]);

    Product::factory()->create([
        'seller_id' => $seller->id,
        'category_id' => $catB->id,
        'name' => 'Jaket Pro',
        'status' => ProductStatus::Approved,
        'stock' => 0,
    ]);

    $response = $this->actingAs($seller)->get(route('seller.products.export', [
        'q' => 'Pro',
        'status' => ProductStatus::Approved->value,
        'category_id' => $catA->id,
        'stock' => 'low',
    ]));

    $response->assertSuccessful();

    $rows = parseExportedProductSpreadsheet($response)
        ->getActiveSheet()
        ->toArray(null, false, false, false);

    expect($rows)->toHaveCount(2)
        ->and($rows[1][0])->toBe('Kabel USB-C Pro');
});

test('admin jurusan exports only direct products of their own up jurusan', function () {
    $category = Category::factory()->create(['name' => 'Jasa Cetak', 'slug' => 'jasa-cetak']);
    $adminJurusanA = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $adminJurusanB = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upA = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusanA->id, 'name' => 'UP DKV']);
    $upB = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusanB->id, 'name' => 'UP TKJ']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $ownUpProduct = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $upA->id,
        'category_id' => $category->id,
        'name' => 'Cetak Banner A3+',
        'sales_method' => ProductSalesMethod::UpJurusan,
        'status' => ProductStatus::Approved,
        'stock' => 40,
    ]);

    Product::factory()->create([
        'seller_id' => $seller->id,
        'up_jurusan_id' => $upA->id,
        'category_id' => $category->id,
        'name' => 'Titipan Seller di UP A',
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);

    Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $upB->id,
        'category_id' => $category->id,
        'name' => 'Servis Laptop UP B',
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);

    $response = $this->actingAs($adminJurusanA)
        ->get(route('admin-jurusan.up-jurusan.products.export', $upA));

    $response->assertSuccessful();
    expect($response->headers->get('content-disposition'))
        ->toContain('export-produk-up-up-dkv-');

    $spreadsheet = parseExportedProductSpreadsheet($response);
    $sheet = $spreadsheet->getActiveSheet();
    $rows = $sheet->toArray(null, false, false, false);

    expect($sheet->getTitle())->toBe('Produk UP Jurusan')
        ->and($rows)->toHaveCount(2)
        ->and($rows[0])->toBe([
            'nama_produk',
            'kategori',
            'harga',
            'harga_coret',
            'stok',
            'deskripsi',
            'status',
            'slug',
            'dibuat_pada',
            'opsi_varian',
            'varian',
        ])
        ->and($rows[1][0])->toBe($ownUpProduct->name);

    $this->actingAs($adminJurusanB)
        ->get(route('admin-jurusan.up-jurusan.products.export', $upA))
        ->assertForbidden();
});

test('admin exports all products with owner details and sold count and respects filters', function () {
    $category = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
    $otherCategory = Category::factory()->create(['name' => 'Minuman', 'slug' => 'minuman']);
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Dapur Sari']);
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id, 'name' => 'UP Kuliner']);

    $sellerProduct = Product::factory()->create([
        'seller_id' => $seller->id,
        'category_id' => $category->id,
        'name' => 'Risoles Mayo',
        'slug' => 'risoles-mayo',
        'price' => 5000,
        'stock' => 15,
        'status' => ProductStatus::Approved,
    ]);

    $order = Order::factory()->create(['user_id' => $buyer->id]);
    OrderItem::factory()->count(2)->create([
        'order_id' => $order->id,
        'product_id' => $sellerProduct->id,
        'product_name' => $sellerProduct->name,
    ]);

    $upProduct = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $upJurusan->id,
        'category_id' => $otherCategory->id,
        'name' => 'Es Teh Manis',
        'slug' => 'es-teh-manis',
        'price' => 4000,
        'stock' => 30,
        'sales_method' => ProductSalesMethod::UpJurusan,
        'status' => ProductStatus::Pending,
    ]);

    $allResponse = $this->actingAs($admin)->get(route('admin.products.export'));
    $allResponse->assertSuccessful();
    expect($allResponse->headers->get('content-disposition'))
        ->toContain('export-produk-admin-');

    $allRows = parseExportedProductSpreadsheet($allResponse)
        ->getActiveSheet()
        ->toArray(null, false, false, false);

    expect($allRows)->toHaveCount(3)
        ->and($allRows[0])->toBe([
            'nama_produk',
            'kategori',
            'pemilik',
            'tipe_pemilik',
            'harga',
            'harga_coret',
            'stok',
            'terjual',
            'tipe',
            'status',
            'slug',
            'dibuat_pada',
        ]);

    $bySlug = collect(array_slice($allRows, 1))->keyBy(fn (array $row): string => (string) $row[10]);

    expect($bySlug->get($sellerProduct->slug)[2])->toBe('Dapur Sari')
        ->and($bySlug->get($sellerProduct->slug)[3])->toBe('Penjual')
        ->and((int) $bySlug->get($sellerProduct->slug)[7])->toBe(2);

    expect($bySlug->get($upProduct->slug)[2])->toBe('UP Kuliner')
        ->and($bySlug->get($upProduct->slug)[3])->toBe('UP Jurusan')
        ->and((int) $bySlug->get($upProduct->slug)[7])->toBe(0);

    $filteredResponse = $this->actingAs($admin)->get(route('admin.products.export', [
        'q' => 'Dapur Sari',
        'status' => ProductStatus::Approved->value,
        'category_id' => $category->id,
    ]));

    $filteredResponse->assertSuccessful();
    $filteredRows = parseExportedProductSpreadsheet($filteredResponse)
        ->getActiveSheet()
        ->toArray(null, false, false, false);

    expect($filteredRows)->toHaveCount(2)
        ->and($filteredRows[1][0])->toBe('Risoles Mayo');
});

test('unauthorized roles cannot access product export endpoints', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);

    $this->actingAs($buyer)->get(route('seller.products.export'))->assertForbidden();
    $this->actingAs($buyer)->get(route('admin.products.export'))->assertForbidden();
    $this->actingAs($buyer)->get(route('admin-jurusan.up-jurusan.products.export', $upJurusan))->assertForbidden();

    $this->actingAs($picket)->get(route('seller.products.export'))->assertForbidden();
    $this->actingAs($picket)->get(route('admin.products.export'))->assertForbidden();
    $this->actingAs($picket)->get(route('admin-jurusan.up-jurusan.products.export', $upJurusan))->assertForbidden();

    $this->actingAs($seller)->get(route('admin.products.export'))->assertForbidden();
    $this->actingAs($seller)->get(route('admin-jurusan.up-jurusan.products.export', $upJurusan))->assertForbidden();
});

test('product export neutralizes excel formula injection prefixes', function () {
    $category = Category::factory()->create(['name' => 'ATK', 'slug' => 'atk']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    Product::factory()->create([
        'seller_id' => $seller->id,
        'category_id' => $category->id,
        'name' => '=SUM(A1:A2)',
        'description' => "+cmd|' /C calc'!A0",
    ]);

    $response = $this->actingAs($seller)->get(route('seller.products.export'));
    $response->assertSuccessful();

    $sheet = parseExportedProductSpreadsheet($response)->getActiveSheet();

    expect($sheet->getCell('A2')->getDataType())->toBe(DataType::TYPE_STRING)
        ->and($sheet->getCell('A2')->getValue())->toBe("'=SUM(A1:A2)")
        ->and($sheet->getCell('F2')->getDataType())->toBe(DataType::TYPE_STRING)
        ->and($sheet->getCell('F2')->getValue())->toBe("'+cmd|' /C calc'!A0");
});

test('admin jurusan export writes one row per variant in the import shape', function () {
    $category = Category::factory()->create(['name' => 'Seragam', 'slug' => 'seragam']);
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $up = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $product = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $up->id,
        'category_id' => $category->id,
        'name' => 'Kaos Jurusan',
        'sales_method' => ProductSalesMethod::UpJurusan,
        'variant_label' => 'Ukuran',
    ]);
    ProductVariant::factory()->for($product)->create(['name' => 'S', 'price' => 75000, 'stock' => 10, 'position' => 0]);
    ProductVariant::factory()->for($product)->create(['name' => 'M', 'price' => 80000, 'stock' => 8, 'position' => 1]);
    $product->syncFromVariants();

    $rows = parseExportedProductSpreadsheet(
        $this->actingAs($adminJurusan)->get(route('admin-jurusan.up-jurusan.products.export', $up)),
    )->getActiveSheet()->toArray(null, false, false, false);

    expect($rows)->toHaveCount(3)
        ->and([$rows[1][0], $rows[1][2], $rows[1][4], $rows[1][9], $rows[1][10]])->toBe(['Kaos Jurusan', 75000, 10, 'Ukuran', 'S'])
        ->and([$rows[2][0], $rows[2][2], $rows[2][4], $rows[2][9], $rows[2][10]])->toBe(['Kaos Jurusan', 80000, 8, 'Ukuran', 'M']);
});
