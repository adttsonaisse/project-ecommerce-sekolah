<?php

namespace App\Http\Controllers;

use App\Enums\StoreConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Position;
use App\Models\StoreConsignment;
use App\Models\User;
use App\Support\BuyerSanctionService;
use App\Support\NotificationDispatch;
use App\Support\SellerSanctionService;
use App\Support\StoreConsignments;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** The consignor's side of selling through someone else's store. */
class StoreConsignmentController extends Controller
{
    private const int MAX_WAITING = 5;

    public function index(Request $request): Response
    {
        return Inertia::render('consignments/index', [
            'consignments' => StoreConsignments::payload(StoreConsignment::query()
                ->where('consignor_id', $request->user()?->id)
                ->latest('id')
                ->get()),
            'stores' => $this->stores($request)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $validated = $request->validate([
            'seller_id' => ['required', 'integer'],
            'product_name' => ['required', 'string', 'max:100'],
            'price' => ['required', 'integer', 'min:100', 'max:10000000'],
            'daily_quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'note' => ['nullable', 'string', 'max:500'],
        ], ['seller_id.*' => 'Pilih toko.', 'price.*' => 'Harga minimal Rp 100.', 'daily_quantity.*' => 'Isi jumlah per hari.']);

        if (! $this->stores($request)->whereKey($validated['seller_id'])->exists()) {
            throw ValidationException::withMessages(['seller_id' => 'Toko ini tidak menerima titipan.']);
        }

        if (BuyerSanctionService::activeCheckoutBlocker($user) !== null) {
            throw ValidationException::withMessages(['seller_id' => 'Akun dengan sanksi aktif tidak bisa menitip barang.']);
        }

        $waiting = StoreConsignment::query()
            ->where('consignor_id', $user->id)
            ->where('status', StoreConsignmentStatus::Applied)
            ->count();

        if ($waiting >= self::MAX_WAITING) {
            throw ValidationException::withMessages(['seller_id' => 'Maksimal '.self::MAX_WAITING.' pengajuan yang menunggu jawaban.']);
        }

        $consignment = StoreConsignment::query()->create([
            ...$validated,
            'consignor_id' => $user->id,
            'consignor_name' => $user->name,
            'consignor_type' => $user->position?->code === Position::STUDENT ? StoreConsignment::STUDENT : StoreConsignment::STAFF,
            'status' => StoreConsignmentStatus::Applied,
        ]);

        $this->notify($consignment, 'applied', "{$user->name} mau menitip di tokomu", "{$consignment->product_name} · {$consignment->daily_quantity} pcs per hari");

        return back()->with('success', 'Pengajuan titip terkirim.');
    }

    public function agree(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $user = $this->owner($request, $consignment);

        StoreConsignments::change($consignment, [StoreConsignmentStatus::Offered], StoreConsignments::activate(...));
        $this->notify($consignment, 'agreed', "{$user->name} setuju menitip", "Lengkapi produk {$consignment->product_name} sebelum dijual.");

        return back()->with('success', 'Perjanjian disetujui. Antar barangmu ke toko, ya.');
    }

    public function refuse(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $user = $this->owner($request, $consignment);

        StoreConsignments::change(
            $consignment,
            [StoreConsignmentStatus::Applied, StoreConsignmentStatus::Offered],
            function (StoreConsignment $current): void {
                $current->update(['status' => StoreConsignmentStatus::Ended, 'ended_at' => now()]);
            },
        );
        $this->notify($consignment, 'refused', "{$user->name} batal menitip", $consignment->product_name);

        return back()->with('success', 'Titipan dibatalkan.');
    }

    /**
     * The consignor takes their goods back.
     */
    public function end(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $user = $this->owner($request, $consignment);

        StoreConsignments::end($consignment);
        $this->notify($consignment, 'ended', "{$user->name} mengakhiri titipan", "{$consignment->product_name}. Siapkan sisa barang dan bayar yang belum lunas.");

        return back()->with('success', 'Titipan diakhiri. Ambil sisa barangmu di toko.');
    }

    /**
     * @return Builder<User>
     */
    private function stores(Request $request): Builder
    {
        return User::query()
            ->whereKeyNot($request->user()?->id)
            ->where('role', UserRole::Seller)
            ->whereNotIn('id', SellerSanctionService::suspendedSellerIds())
            ->where(fn (Builder $query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    private function owner(Request $request, StoreConsignment $consignment): User
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless($consignment->consignor_id === $user->id, 403);

        return $user;
    }

    private function notify(StoreConsignment $consignment, string $event, string $title, string $description): void
    {
        NotificationDispatch::toUser(
            $consignment->seller_id,
            'product',
            "store-consignment:{$consignment->id}:{$event}:".now()->getTimestampMs(),
            ['title' => $title, 'description' => $description, 'href' => route('seller.consignments.index', ['tab' => 'consignors'], false)],
        );
    }
}
