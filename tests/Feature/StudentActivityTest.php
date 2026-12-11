<?php

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementSource;
use App\Enums\StoreConsignmentStatus;
use App\Enums\UserRole;
use App\Models\MajorGroup;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Position;
use App\Models\Product;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\StoreConsignment;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use Database\Seeders\SchoolReferenceSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(SchoolReferenceSeeder::class);
    $this->travelTo('2026-12-11 08:00:00');
    $this->admin = User::factory()->create(['role' => UserRole::Admin]);
});

function department(string $code): MajorGroup
{
    return MajorGroup::query()->where('code', $code)->firstOrFail();
}

function departmentAdmin(?string $code): User
{
    $user = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $user->major_group_id = $code === null ? null : department($code)->id;
    $user->save();

    return $user;
}

function activityStudent(string $class, string $name, UserRole $role = UserRole::Buyer): User
{
    $classId = SchoolClass::query()->where('name', $class)->valueOrFail('id');
    $positionId = Position::query()->where('code', Position::STUDENT)->valueOrFail('id');
    $user = User::factory()->create(['name' => $name, 'role' => $role, 'class_id' => $classId, 'position_id' => $positionId]);
    $member = SchoolMember::factory()->create(['name' => $name, 'class_id' => $classId]);
    $member->user_id = $user->id;
    $member->save();

    return $user;
}

/** An order of $items items from one seller. */
function activityOrder(User $buyer, User $seller, int $items = 1, array $item = [], array $order = []): Order
{
    $model = Order::factory()->create(['user_id' => $buyer->id, ...$order]);

    foreach (range(1, $items) as $ignored) {
        $product = Product::factory()->for($seller, 'seller')->approved()->create();
        OrderItem::factory()->create([
            'order_id' => $model->id, 'product_id' => $product->id, 'quantity' => 1, 'subtotal' => 5000,
            'status' => OrderItemStatus::Completed, 'payment_status' => PaymentStatus::Paid,
            ...$item,
        ]);
    }

    return $model;
}

/** @return array<string, array<string, mixed>> rows by student name */
function activityRows($test, User $viewer, string $prefix, array $query = []): array
{
    $rows = [];
    $test->actingAs($viewer)->get(route("{$prefix}.student-activity.index", $query))->assertOk()
        ->assertInertia(function (Assert $page) use (&$rows) {
            $page->component('student-activity/index');
            $rows = collect($page->toArray()['props']['report']['students']['data'])->keyBy('name')->all();
        });

    return $rows;
}

test('counts one transaction per order, and skips unpaid, refunded and cancelled ones', function () {
    $seller = activityStudent('XI RPL 1', 'Sari', UserRole::Seller);
    $buyer = activityStudent('X DKV 1', 'Budi');
    activityOrder($buyer, $seller, items: 3);
    activityOrder($buyer, $seller, item: ['payment_status' => PaymentStatus::Unpaid]);
    activityOrder($buyer, $seller, item: ['payment_status' => PaymentStatus::Refunded]);
    activityOrder($buyer, $seller, item: ['status' => OrderItemStatus::Cancelled]);

    $rows = activityRows($this, $this->admin, 'admin');

    expect($rows['Budi'])->toMatchArray(['buys' => 1, 'sells' => 0, 'total' => 1, 'spent' => 15000, 'department' => 'DKV', 'class' => 'X DKV 1'])
        ->and($rows['Sari'])->toMatchArray(['buys' => 0, 'sells' => 1, 'total' => 1, 'sold' => 15000, 'department' => 'PPLG']);
});

test('counts till purchases, till sales and goods consigned to a store', function () {
    $student = activityStudent('XI RPL 1', 'Sari', UserRole::Seller);
    $store = activityStudent('XI RPL 1', 'Toko', UserRole::Seller);
    $unit = UpJurusan::factory()->create();
    $officer = User::factory()->create(['role' => UserRole::PicketOfficer]);
    $sale = UpJurusanPosSale::query()->create(['up_jurusan_id' => $unit->id, 'user_id' => $officer->id, 'buyer_id' => $student->id, 'code' => 'POS-1', 'total_quantity' => 2, 'total_amount' => 8000]);
    $consignment = UpJurusanConsignment::factory()->create(['seller_id' => $student->id, 'up_jurusan_id' => $unit->id]);

    foreach ([1, 2] as $ignored) {
        $last = UpJurusanStockMovement::query()->create(['up_jurusan_consignment_id' => $consignment->id, 'up_jurusan_id' => $unit->id, 'up_jurusan_pos_sale_id' => $sale->id, 'user_id' => $officer->id, 'type' => 'out', 'source' => StockMovementSource::PosSale, 'quantity' => 1, 'unit_price' => 4000, 'gross_amount' => 4000, 'commission_amount' => 400, 'seller_amount' => 3600]);
    }

    $order = activityOrder(User::factory()->create(), $store);
    StoreConsignment::query()->create(['seller_id' => $store->id, 'consignor_id' => $student->id, 'consignor_name' => 'Sari', 'consignor_type' => StoreConsignment::STUDENT, 'product_id' => OrderItem::query()->where('order_id', $order->id)->value('product_id'), 'product_name' => 'Risol', 'price' => 5000, 'daily_quantity' => 5, 'status' => StoreConsignmentStatus::Active]);

    expect(activityRows($this, $this->admin, 'admin')['Sari'])
        ->toMatchArray(['buys' => 1, 'sells' => 2, 'spent' => 8000, 'sold' => 13000]);

    $this->get(route('admin.student-activity.show', $student))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('student-activity/show')->has('transactions.data', 3)
            ->where('transactions.data', fn ($rows) => collect($rows)->every(fn ($row) => count($row['items']) > 0)));

    UpJurusanStockMovement::query()->create(['up_jurusan_consignment_id' => $consignment->id, 'up_jurusan_id' => $unit->id, 'user_id' => $officer->id, 'type' => 'in', 'source' => StockMovementSource::Reverse, 'quantity' => 1, 'unit_price' => 4000, 'gross_amount' => 4000, 'commission_amount' => 400, 'seller_amount' => 3600, 'reverses_movement_id' => $last->id]);

    expect(activityRows($this, $this->admin, 'admin')['Sari']['sold'])->toBe(9000);
});

test('a department admin only ever sees their own department', function () {
    $mine = activityStudent('XII RPL 1', 'Milik PPLG');
    $tenth = activityStudent('X PPLG 1', 'Kelas Sepuluh');
    $other = activityStudent('XI AK 1', 'Milik AKL');
    $departmentAdmin = departmentAdmin('software-engineering');

    expect(array_keys(activityRows($this, $departmentAdmin, 'admin-jurusan')))->toEqualCanonicalizing(['Milik PPLG', 'Kelas Sepuluh'])
        // Asking for another department or class changes nothing.
        ->and(array_keys(activityRows($this, $departmentAdmin, 'admin-jurusan', ['department' => department('accounting')->id])))->toHaveCount(2)
        ->and(activityRows($this, $departmentAdmin, 'admin-jurusan', ['class_id' => $other->class_id]))->toBe([]);

    $this->get(route('admin-jurusan.student-activity.show', $mine))->assertOk();
    $this->get(route('admin-jurusan.student-activity.show', $tenth))->assertOk();
    $this->get(route('admin-jurusan.student-activity.show', $other))->assertNotFound();
    $this->get(route('admin-jurusan.student-activity.show', ['user' => $other, 'department' => department('accounting')->id]))->assertNotFound();
    $this->get(route('admin.student-activity.index'))->assertForbidden();

    $csv = $this->get(route('admin-jurusan.student-activity.export', ['format' => 'csv', 'department' => department('accounting')->id]))->streamedContent();
    expect($csv)->toContain('Milik PPLG')->not->toContain('Milik AKL');
});

test('a department admin without a department sees nobody', function () {
    $student = activityStudent('XII RPL 1', 'Siswa');
    $this->actingAs(departmentAdmin(null));

    $this->get(route('admin-jurusan.student-activity.index'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('report', null));
    $this->get(route('admin-jurusan.student-activity.show', $student))->assertForbidden();
    $this->get(route('admin-jurusan.student-activity.export'))->assertForbidden();
});

test('an admin sees all six departments and can pick one', function () {
    foreach (['XI AK 1', 'XI MP 1', 'XI BD 1', 'X PM 1', 'XI DKV 1', 'XI RPL 1', 'XI TKJ 1'] as $class) {
        activityStudent($class, $class);
    }

    $this->actingAs($this->admin)->get(route('admin.student-activity.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('report.summary.students', 7)
            ->where('report.groups', fn ($groups) => collect($groups)->pluck('students', 'code')->all() === ['AKL' => 1, 'DKV' => 1, 'MPLB' => 1, 'PM/BD/BR' => 2, 'PPLG' => 1, 'TJKT' => 1]));

    expect(array_keys(activityRows($this, $this->admin, 'admin', ['department' => department('business-marketing')->id])))
        ->toEqualCanonicalizing(['XI BD 1', 'X PM 1']);
});

test('others can not open the report', function (UserRole $role) {
    $this->actingAs(User::factory()->create(['role' => $role]));
    $this->get(route('admin.student-activity.index'))->assertForbidden();
    $this->get(route('admin-jurusan.student-activity.index'))->assertForbidden();
})->with([UserRole::Buyer, UserRole::Seller, UserRole::PicketOfficer]);

test('filters by period, activity and name, and leaves out teachers and graduates', function () {
    $seller = activityStudent('XI RPL 1', 'Sari', UserRole::Seller);
    $buyer = activityStudent('XI RPL 1', 'Budi');
    activityStudent('XI RPL 1', 'Diam');
    $graduate = activityStudent('XII RPL 1', 'Lulusan');
    $graduate->schoolMember->forceFill(['graduated_at' => now()])->save();
    User::factory()->create(['name' => 'Guru', 'position_id' => Position::query()->where('code', Position::TEACHER)->value('id')]);
    // 30 November 18:00 UTC is already 1 December at school.
    activityOrder($buyer, $seller, order: ['created_at' => '2026-11-30 18:00:00']);
    activityOrder($buyer, $seller, order: ['created_at' => '2026-07-15 03:00:00']);
    activityOrder($buyer, $seller, order: ['created_at' => '2026-05-15 03:00:00']);

    $buys = fn (string $period) => activityRows($this, $this->admin, 'admin', ['period' => $period])['Budi']['buys'];

    expect($buys('month'))->toBe(1)
        ->and($buys('semester'))->toBe(2)
        ->and($buys('all'))->toBe(3)
        ->and(array_keys(activityRows($this, $this->admin, 'admin')))->toEqualCanonicalizing(['Sari', 'Budi', 'Diam'])
        ->and(array_keys(activityRows($this, $this->admin, 'admin', ['activity' => 'inactive'])))->toBe(['Diam'])
        ->and(array_keys(activityRows($this, $this->admin, 'admin', ['q' => 'bud'])))->toBe(['Budi']);
});

test('only an admin assigns a department admin to a department', function () {
    $departmentAdmin = departmentAdmin(null);
    $payload = ['major_group_id' => department('visual-design')->id];

    $this->actingAs($departmentAdmin)->put(route('admin.users.department', $departmentAdmin), $payload)->assertForbidden();
    $this->actingAs($this->admin)->put(route('admin.users.department', $this->admin), $payload)->assertNotFound();
    $this->put(route('admin.users.department', $departmentAdmin), $payload)->assertSessionHasNoErrors();

    expect($departmentAdmin->refresh()->major_group_id)->toBe($payload['major_group_id']);
});

test('the comparison covers every class and adds up the money', function () {
    $seller = activityStudent('XI RPL 1', 'Sari', UserRole::Seller);
    $buyer = activityStudent('X PPLG 1', 'Budi');
    activityStudent('XI AK 1', 'Jurusan lain');
    activityOrder($buyer, $seller, items: 2);

    $this->actingAs(departmentAdmin('software-engineering'))->get(route('admin-jurusan.student-activity.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('scope.department.code', 'PPLG')
            ->where('report.summary', ['students' => 2, 'active' => 2, 'buys' => 1, 'sells' => 1, 'spent' => 10000, 'sold' => 10000])
            ->where('report.groups', fn ($groups) => collect($groups)->pluck('buys', 'name')->all() === ['X PPLG 1' => 1, 'XI RPL 1' => 0, 'XII RPL 1' => 0])
            ->where('report.departments', []));

    // Picking a department keeps all six in view but narrows the rest.
    $this->actingAs($this->admin)->get(route('admin.student-activity.index', ['department' => department('accounting')->id]))
        ->assertInertia(fn (Assert $page) => $page
            ->has('report.groups', 6)
            ->where('report.groups.0.code', 'PPLG')
            ->where('report.summary.students', 1)
            ->where('report.classes', fn ($classes) => collect($classes)->pluck('name')->contains('XI RPL 1') === false));
});

test("a student's page breaks their transactions down", function () {
    $seller = activityStudent('XI RPL 1', 'Sari', UserRole::Seller);
    $buyer = activityStudent('XI RPL 1', 'Budi');
    $other = User::factory()->create(['role' => UserRole::Seller]);
    $order = activityOrder($buyer, $seller, items: 2, order: ['created_at' => '2026-07-15 03:00:00']);
    OrderItem::factory()->create([
        'order_id' => $order->id, 'product_id' => Product::factory()->for($other, 'seller'), 'product_name' => 'Punya orang lain',
        'subtotal' => 7000, 'status' => OrderItemStatus::Completed, 'payment_status' => PaymentStatus::Paid,
    ]);
    activityOrder($seller, $other);

    $this->actingAs(departmentAdmin('software-engineering'));
    $this->get(route('admin-jurusan.student-activity.show', $seller))->assertInertia(fn (Assert $page) => $page
        ->where('student.department_name', 'Pengembangan Perangkat Lunak dan Gim')
        ->where('channels', ['buy-online' => 1, 'sell-online' => 1])
        ->has('timeline', 6)
        ->where('timeline.0', ['label' => 'Jul', 'buys' => 0, 'sells' => 1])
        ->where('timeline.5', ['label' => 'Des', 'buys' => 1, 'sells' => 0])
        ->has('transactions.data', 2));

    // Only the student's own goods, not the rest of the buyer's order.
    $this->get(route('admin-jurusan.student-activity.show', [$seller, 'kind' => 'sell']))->assertInertia(fn (Assert $page) => $page
        ->has('transactions.data', 1)
        ->has('transactions.data.0.items', 2)
        ->where('transactions.data.0.items', fn ($items) => collect($items)->pluck('name')->doesntContain('Punya orang lain')));

    $this->get(route('admin-jurusan.student-activity.show', [$seller, 'period' => 'month']))
        ->assertInertia(fn (Assert $page) => $page->has('timeline', 5)->where('timeline.1.buys', 1));

    $csv = $this->get(route('admin-jurusan.student-activity.students.export', [$seller, 'format' => 'csv']))->streamedContent();
    expect($csv)->toContain('Jual', 'Beli', $order->code);
    $this->actingAs(departmentAdmin('accounting'))->get(route('admin-jurusan.student-activity.students.export', $seller))->assertNotFound();
});
