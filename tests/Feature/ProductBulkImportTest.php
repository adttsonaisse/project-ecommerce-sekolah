<?php

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\SanctionStatus;
use App\Enums\SanctionType;
use App\Enums\UserRole;
use App\Events\ProductPendingModeration;
use App\Models\Category;
use App\Models\Product;
use App\Models\Sanction;
use App\Models\UpJurusan;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

function createProductImportWorkbook(string $filename, array $rows): UploadedFile
{
    $spreadsheet = new Spreadsheet;
    $sheet = $spreadsheet->getActiveSheet();
    $sheet->setTitle('Data Produk');

    foreach ($rows as $rowIdx => $rowValues) {
        foreach ($rowValues as $colIdx => $value) {
            $col = Coordinate::stringFromColumnIndex($colIdx + 1);
            $sheet->setCellValue("{$col}".($rowIdx + 1), $value);
        }
    }

    $tempPath = tempnam(sys_get_temp_dir(), 'educart_prod_xlsx_');
    $xlsxPath = $tempPath.'.xlsx';
    @unlink($tempPath);

    $writer = new Xlsx($spreadsheet);
    $writer->save($xlsxPath);

    return new UploadedFile(
        $xlsxPath,
        $filename,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        null,
        true,
    );
}

test('seller and admin jurusan can download product excel templates', function () {
    Category::factory()->create(['name' => 'Alat Tulis', 'slug' => 'alat-tulis']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);

    $sellerRes = $this->actingAs($seller)
        ->get(route('seller.products.import.template'));
    $sellerRes->assertOk();

    $tmpSeller = tempnam(sys_get_temp_dir(), 'tpl_ps_').'.xlsx';
    file_put_contents($tmpSeller, $sellerRes->streamedContent());
    $sellerBook = IOFactory::load($tmpSeller);
    @unlink($tmpSeller);

    expect($sellerBook->getSheetCount())->toBe(2)
        ->and($sellerBook->getSheet(0)->getCell('A1')->getValue())->toBe('nama_produk')
        ->and($sellerBook->getSheet(0)->getCell('I1')->getValue())->toBe('nama_file_foto')
        ->and($sellerBook->getSheet(1)->getTitle())->toBe('Referensi Kategori')
        ->and($sellerBook->getSheet(1)->getCell('A2')->getValue())->toBe('Alat Tulis');

    $upRes = $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.up-jurusan.products.import.template', $upJurusan));
    $upRes->assertOk();

    $tmpUp = tempnam(sys_get_temp_dir(), 'tpl_pu_').'.xlsx';
    file_put_contents($tmpUp, $upRes->streamedContent());
    $upBook = IOFactory::load($tmpUp);
    @unlink($tmpUp);

    expect($upBook->getSheetCount())->toBe(2)
        ->and($upBook->getSheet(0)->getCell('A1')->getValue())->toBe('nama_produk')
        ->and($upBook->getSheet(0)->getCell('G1')->getValue())->toBe('nama_file_foto');
});

test('seller can import ready stock and pre-order products as draft with image hints', function () {
    Category::factory()->create(['name' => 'Alat Tulis', 'slug' => 'alat-tulis']);
    Category::factory()->create(['name' => 'Seragam', 'slug' => 'seragam']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $workbook = createProductImportWorkbook('produk-seller.xlsx', [
        ['nama_produk', 'kategori', 'harga', 'harga_coret', 'stok', 'deskripsi', 'tipe', 'estimasi_po_hari', 'nama_file_foto'],
        ['Pulpen Gel Hitam', 'Alat Tulis', '5000', '7000', '25', 'Pulpen gel tinta hitam pekat untuk catatan sekolah.', 'ready_stock', '', 'pulpen.jpg'],
        ['Kaos Praktik RPL', 'seragam', '75000', '', '', 'Kaos praktik bahan combed 30s nyaman dipakai.', 'pre_order', '7', 'kaos.png'],
    ]);

    $this->actingAs($seller)
        ->post(route('seller.products.import.store'), ['file' => $workbook])
        ->assertRedirect(route('seller.products.import.index'))
        ->assertSessionHas('success');

    $this->assertDatabaseHas('products', [
        'seller_id' => $seller->id,
        'name' => 'Pulpen Gel Hitam',
        'price' => 5000,
        'original_price' => 7000,
        'stock' => 25,
        'fulfillment_type' => ProductFulfillmentType::ReadyStock->value,
        'status' => ProductStatus::Draft->value,
        'image' => null,
    ]);

    $this->assertDatabaseHas('products', [
        'seller_id' => $seller->id,
        'name' => 'Kaos Praktik RPL',
        'price' => 75000,
        'stock' => 0,
        'fulfillment_type' => ProductFulfillmentType::PreOrder->value,
        'pre_order_estimate_days' => 7,
        'status' => ProductStatus::Draft->value,
        'image' => null,
    ]);

    $this->actingAs($seller)
        ->get(route('seller.products.import.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('seller/products/import')
            ->where('hasActiveBatch', true)
            ->has('batchProducts', 2)
            ->where('importSummary.created', 2)
            ->where('importSummary.skipped', 0),
        );
});

test('partial product excel import saves valid rows and records row errors', function () {
    Category::factory()->create(['name' => 'Alat Tulis', 'slug' => 'alat-tulis']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $workbook = createProductImportWorkbook('mixed.xlsx', [
        ['nama_produk', 'kategori', 'harga', 'harga_coret', 'stok', 'deskripsi', 'tipe', 'estimasi_po_hari', 'nama_file_foto'],
        ['Produk Valid', 'Alat Tulis', 10000, 12000, 15, 'Deskripsi lengkap produk valid minimal sepuluh karakter.', 'ready_stock', '', 'valid.jpg'],
        ['Kategori Salah', 'Kategori Gaib', 10000, '', 5, 'Deskripsi lengkap produk kategori salah.', 'ready_stock', '', ''],
        ['Harga Coret Salah', 'Alat Tulis', 15000, 10000, 5, 'Deskripsi lengkap harga coret lebih kecil.', 'ready_stock', '', ''],
        ['PO Tanpa Hari', 'Alat Tulis', 20000, '', '', 'Deskripsi lengkap pre order tanpa estimasi.', 'pre_order', '', ''],
    ]);

    $this->actingAs($seller)
        ->post(route('seller.products.import.store'), ['file' => $workbook])
        ->assertRedirect(route('seller.products.import.index'));

    $this->actingAs($seller)
        ->get(route('seller.products.import.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('importSummary.created', 1)
            ->where('importSummary.skipped', 3)
            ->has('importSummary.errors', 3),
        );

    $this->assertDatabaseHas('products', ['name' => 'Produk Valid', 'seller_id' => $seller->id]);
    $this->assertDatabaseMissing('products', ['name' => 'Kategori Salah']);
});

test('seller can upload bulk photos as draft or submit photographed drafts to moderation', function () {
    Storage::fake('r2');
    Event::fake([ProductPendingModeration::class]);

    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $category = Category::factory()->create();

    $draftOne = Product::factory()->for($seller, 'seller')->for($category)->create([
        'name' => 'Draft Satu',
        'status' => ProductStatus::Draft,
        'image' => null,
    ]);
    $draftTwo = Product::factory()->for($seller, 'seller')->for($category)->create([
        'name' => 'Draft Dua',
        'status' => ProductStatus::Draft,
        'image' => null,
    ]);

    // Step A: Save photo for Draft Satu only, keep as Draft
    $this->actingAs($seller)
        ->post(route('seller.products.import.photos.store'), [
            'action' => 'draft',
            'product_ids' => [$draftOne->id, $draftTwo->id],
            'photos' => [
                $draftOne->id => UploadedFile::fake()->image('satu.jpg'),
            ],
        ])
        ->assertRedirect(route('seller.products.import.index'));

    $draftOne->refresh();
    $draftTwo->refresh();

    expect($draftOne->image)->not->toBeNull()
        ->and($draftOne->status)->toBe(ProductStatus::Draft)
        ->and($draftTwo->image)->toBeNull();
    Storage::disk('r2')->assertExists((string) $draftOne->image);
    Event::assertNotDispatched(ProductPendingModeration::class);

    // Step B: Publish with Draft Satu having photo, Draft Dua still missing photo -> Draft Satu moves to Pending, Draft Dua stays Draft
    $this->actingAs($seller)
        ->post(route('seller.products.import.photos.store'), [
            'action' => 'publish',
            'product_ids' => [$draftOne->id, $draftTwo->id],
        ])
        ->assertRedirect(route('seller.products.import.index'));

    expect($draftOne->fresh()->status)->toBe(ProductStatus::Pending)
        ->and($draftTwo->fresh()->status)->toBe(ProductStatus::Draft);
    Event::assertDispatched(ProductPendingModeration::class, fn (ProductPendingModeration $event) => $event->productId === $draftOne->id);

    // Step C: Upload photo for Draft Dua and publish -> redirects to seller.products.index
    $this->actingAs($seller)
        ->post(route('seller.products.import.photos.store'), [
            'action' => 'publish',
            'product_ids' => [$draftTwo->id],
            'photos' => [
                $draftTwo->id => UploadedFile::fake()->image('dua.png'),
            ],
        ])
        ->assertRedirect(route('seller.products.index'));

    expect($draftTwo->fresh()->status)->toBe(ProductStatus::Pending)
        ->and($draftTwo->fresh()->image)->not->toBeNull();
    Storage::disk('r2')->assertExists((string) $draftTwo->fresh()->image);
});

test('admin jurusan can import products for their UP Jurusan and publish with bulk photos', function () {
    Storage::fake('r2');

    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    Category::factory()->create(['name' => 'Jasa Desain', 'slug' => 'jasa-desain']);

    $workbook = createProductImportWorkbook('up-produk.xlsx', [
        ['nama_produk', 'kategori', 'harga', 'harga_coret', 'stok', 'deskripsi', 'nama_file_foto'],
        ['Cetak Banner A3', 'Jasa Desain', 25000, '', 20, 'Cetak banner full color bahan flexi berkualitas.', 'banner.jpg'],
        ['Stiker Vinyl', 'Jasa Desain', 10000, '', 50, 'Stiker vinyl anti air ukuran A3 plus potong.', 'stiker.jpg'],
    ]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.up-jurusan.products.import.store', $upJurusan), [
            'file' => $workbook,
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.products.import.index', $upJurusan));

    $banner = Product::query()->where('name', 'Cetak Banner A3')->firstOrFail();
    $stiker = Product::query()->where('name', 'Stiker Vinyl')->firstOrFail();

    expect($banner->seller_id)->toBeNull()
        ->and($banner->up_jurusan_id)->toBe($upJurusan->id)
        ->and($banner->sales_method)->toBe(ProductSalesMethod::UpJurusan)
        ->and($banner->status)->toBe(ProductStatus::Draft);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.up-jurusan.products.import.photos.store', $upJurusan), [
            'action' => 'publish',
            'product_ids' => [$banner->id, $stiker->id],
            'photos' => [
                $banner->id => UploadedFile::fake()->image('banner.jpg'),
                $stiker->id => UploadedFile::fake()->image('stiker.jpg'),
            ],
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.show', $upJurusan));

    expect($banner->fresh()->status)->toBe(ProductStatus::Approved)
        ->and($stiker->fresh()->status)->toBe(ProductStatus::Approved);
    Storage::disk('r2')->assertExists((string) $banner->fresh()->image);
    Storage::disk('r2')->assertExists((string) $stiker->fresh()->image);
});

test('authorization and listing ban guards protect product import endpoints', function () {
    Storage::fake('r2');

    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $otherSeller = User::factory()->create(['role' => UserRole::Seller]);
    $bannedSeller = User::factory()->create(['role' => UserRole::Seller]);

    Sanction::query()->create([
        'user_id' => $bannedSeller->id,
        'issued_by' => $admin->id,
        'type' => SanctionType::ListingBan->value,
        'status' => SanctionStatus::Active->value,
        'reason' => 'Ditangguhkan sementara',
        'starts_at' => now()->subHour(),
        'ends_at' => now()->addDay(),
    ]);

    $adminJurusanA = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $adminJurusanB = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upA = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusanA->id]);

    $otherProduct = Product::factory()->for($otherSeller, 'seller')->create([
        'status' => ProductStatus::Draft,
        'image' => null,
    ]);

    // Buyer cannot access seller or admin-jurusan import
    $this->actingAs($buyer)->get(route('seller.products.import.index'))->assertForbidden();
    $this->actingAs($buyer)->get(route('admin-jurusan.up-jurusan.products.import.index', $upA))->assertForbidden();

    // Admin Jurusan B cannot access UP Jurusan A import
    $this->actingAs($adminJurusanB)->get(route('admin-jurusan.up-jurusan.products.import.index', $upA))->assertForbidden();

    // Banned seller cannot access seller import
    $this->actingAs($bannedSeller)
        ->get(route('seller.products.import.index'))
        ->assertRedirect(route('seller.dashboard'))
        ->assertSessionHasErrors('sanction');

    // Seller cannot upload photo or publish another seller's product
    $this->actingAs($seller)
        ->post(route('seller.products.import.photos.store'), [
            'action' => 'publish',
            'product_ids' => [$otherProduct->id],
            'photos' => [
                $otherProduct->id => UploadedFile::fake()->image('hack.jpg'),
            ],
        ])
        ->assertRedirect(route('seller.products.import.index'));

    expect($otherProduct->fresh()->image)->toBeNull()
        ->and($otherProduct->fresh()->status)->toBe(ProductStatus::Draft);
});

test('admin jurusan imports a product with variants from one row per variant', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    Category::factory()->create(['name' => 'Seragam', 'slug' => 'seragam']);

    $workbook = createProductImportWorkbook('up-varian.xlsx', [
        ['nama_produk', 'kategori', 'harga', 'harga_coret', 'stok', 'deskripsi', 'nama_file_foto', 'opsi_varian', 'varian'],
        ['Kaos Jurusan', 'Seragam', 75000, 90000, 10, 'Kaos jurusan bahan cotton combed 30s.', 'kaos.jpg', 'Ukuran', 'S'],
        ['Kaos Jurusan', '', 80000, '', 8, '', '', '', 'M'],
        ['Kaos Jurusan', '', 85000, '', 'abc', '', '', '', 'L'],
        ['kaos jurusan', '', 85000, '', 4, '', '', '', 'm'],
        ['Topi Jurusan', 'Tidak Ada', 30000, '', 5, 'Topi jurusan bordir logo sekolah.', '', 'Warna', 'Hitam'],
        ['Topi Jurusan', '', 30000, '', 5, '', '', '', 'Putih'],
        ['Stiker Vinyl', 'Seragam', 10000, '', 50, 'Stiker vinyl anti air ukuran A3 plus potong.', '', '', ''],
    ]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.up-jurusan.products.import.store', $upJurusan), ['file' => $workbook])
        ->assertRedirect(route('admin-jurusan.up-jurusan.products.import.index', $upJurusan));

    $kaos = Product::query()->where('name', 'Kaos Jurusan')->sole();

    expect($kaos->variant_label)->toBe('Ukuran')
        ->and($kaos->variants->map(fn ($v) => [$v->name, $v->price, $v->stock])->all())
        ->toBe([['S', 75000, 10], ['M', 80000, 8]])
        ->and($kaos->price)->toBe(75000)
        ->and($kaos->original_price)->toBe(90000)
        ->and($kaos->stock)->toBe(18)
        ->and($kaos->seller_id)->toBeNull()
        ->and($kaos->status)->toBe(ProductStatus::Draft)
        ->and(Product::query()->where('name', 'Topi Jurusan')->exists())->toBeFalse()
        ->and(Product::query()->where('name', 'Stiker Vinyl')->sole()->variants)->toHaveCount(0);

    $errors = collect(session("up_jurusan_product_import_batch.{$upJurusan->id}.summary.errors"))
        ->pluck('message', 'row');

    expect($errors[4])->toContain('Stok varian')
        ->and($errors[5])->toContain("Varian 'm' sudah ada")
        ->and($errors[6])->toContain('Kategori')
        ->and($errors[7])->toContain('baris pertama produk')
        ->and(count($errors))->toBe(4);

    $this->get(route('admin-jurusan.up-jurusan.products.import.index', $upJurusan))
        ->assertInertia(fn (Assert $page) => $page
            ->where('batchProducts', fn ($products) => collect($products)
                ->firstWhere('name', 'Kaos Jurusan')['variants'][1]['name'] === 'M'));
});
