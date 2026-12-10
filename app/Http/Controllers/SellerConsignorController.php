<?php

namespace App\Http\Controllers;

use App\Enums\PaymentMethod;
use App\Enums\StoreConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Position;
use App\Models\Product;
use App\Models\StoreConsignment;
use App\Models\User;
use App\Support\NotificationDispatch;
use App\Support\StoreConsignments;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** The store's side of selling other people's goods. */
class SellerConsignorController extends Controller
{
    private const TYPES = [StoreConsignment::STUDENT, StoreConsignment::STAFF, StoreConsignment::OUTSIDE];

    /**
     * People a seller can make an agreement with.
     */
    public function accounts(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:60'],
            'type' => ['required', Rule::in([StoreConsignment::STUDENT, StoreConsignment::STAFF])],
        ]);

        return response()->json($this->people($request, $validated['type'])
            ->whereLike('name', '%'.addcslashes($validated['q'], '%_\\').'%')
            ->with('schoolClass:id,name')
            ->orderBy('name')
            ->limit(6)
            ->get(['id', 'name', 'class_id'])
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'detail' => $user->schoolClass?->name,
            ]));
    }

    public function store(Request $request): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();
        $terms = $this->terms($request);
        $who = $request->validate([
            'type' => ['required', Rule::in(self::TYPES)],
            'account_id' => ['required_unless:type,'.StoreConsignment::OUTSIDE, 'nullable', 'integer'],
            'name' => ['required_if:type,'.StoreConsignment::OUTSIDE, 'nullable', 'string', 'max:80'],
        ], ['account_id.*' => 'Pilih akun penitip.', 'name.*' => 'Isi nama penitip.']);

        $outside = $who['type'] === StoreConsignment::OUTSIDE;
        $person = $outside ? null : $this->people($request, $who['type'])->whereKey($who['account_id'])->first();

        if (! $outside && $person === null) {
            throw ValidationException::withMessages(['account_id' => 'Akun ini tidak bisa dipilih.']);
        }

        $consignment = DB::transaction(function () use ($seller, $terms, $who, $person, $outside): StoreConsignment {
            $consignment = StoreConsignment::query()->create([
                ...$terms,
                'seller_id' => $seller->id,
                'consignor_id' => $person?->id,
                'consignor_name' => $person->name ?? trim((string) $who['name']),
                'consignor_type' => $who['type'],
                'status' => StoreConsignmentStatus::Offered,
            ]);

            // Nobody can answer in the app, so the store's own word starts it.
            if ($outside) {
                StoreConsignments::activate($consignment);
            }

            return $consignment;
        });

        if ($outside) {
            return back()->with('success', 'Penitip ditambahkan. Lengkapi produknya di halaman Produk sebelum dijual.');
        }

        $this->sendOffer($consignment, $seller);

        return back()->with('success', "Perjanjian dikirim ke {$consignment->consignor_name}.");
    }

    /**
     * Answers an application with the store's terms.
     */
    public function offer(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $seller = $this->owner($request, $consignment);
        $terms = $this->terms($request);

        StoreConsignments::change($consignment, [StoreConsignmentStatus::Applied], function (StoreConsignment $current) use ($terms): void {
            $current->update([...$terms, 'status' => StoreConsignmentStatus::Offered]);
        });

        $this->sendOffer($consignment, $seller);

        return back()->with('success', "Perjanjian dikirim ke {$consignment->consignor_name}.");
    }

    public function decline(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $seller = $this->owner($request, $consignment);
        $reason = trim($request->validate(['reason' => ['required', 'string', 'max:1000']])['reason']);

        StoreConsignments::change($consignment, [StoreConsignmentStatus::Applied], function (StoreConsignment $current) use ($reason): void {
            $current->update(['status' => StoreConsignmentStatus::Declined, 'response' => $reason]);
        });

        $this->notify($consignment, 'declined', "{$seller->name} menolak titipanmu", "{$consignment->product_name}: {$reason}");

        return back()->with('success', 'Pengajuan ditolak.');
    }

    /**
     * Takes back an offer, or ends a running agreement.
     */
    public function end(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $seller = $this->owner($request, $consignment);

        StoreConsignments::change(
            $consignment,
            [StoreConsignmentStatus::Offered, StoreConsignmentStatus::Active],
            function (StoreConsignment $current): void {
                $current->update(['status' => StoreConsignmentStatus::Ended, 'ended_at' => now()]);
                $product = Product::query()->lockForUpdate()->find($current->product_id);

                // The goods go back to their owner, so nothing is left to sell.
                $product?->update(['stock' => 0]);
                $product?->variants()->update(['stock' => 0]);
            },
        );

        $this->notify($consignment, 'ended', "Titipan di {$seller->name} berakhir", "{$consignment->product_name}. Ambil sisa barangmu di toko.");

        return back()->with('success', 'Titipan diakhiri.');
    }

    public function pay(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $seller = $this->owner($request, $consignment);
        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:1'],
            'method' => ['required', Rule::in([PaymentMethod::Cash->value, PaymentMethod::Transfer->value])],
        ]);
        $amount = (int) $validated['amount'];
        $method = PaymentMethod::from($validated['method']);

        StoreConsignments::pay($consignment, $amount, $method);

        $rupiah = 'Rp '.number_format($amount, 0, ',', '.');
        $this->notify($consignment, 'paid', "{$seller->name} membayar titipanmu", "{$consignment->product_name} · {$rupiah} lewat {$method->label()}.");

        return back()->with('success', "Pembayaran {$rupiah} ke {$consignment->consignor_name} tercatat.");
    }

    /**
     * Starts the agreed afternoon discount, or ends it with 0 percent.
     */
    public function discount(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $seller = $this->owner($request, $consignment);
        $percent = (int) $request->validate(['percent' => ['required', 'integer', Rule::in([0, 10, 20, 30, 50])]])['percent'];

        StoreConsignments::discount($consignment, $percent);

        if ($percent === 0) {
            return back()->with('success', 'Harga kembali normal.');
        }

        $this->notify($consignment, 'discounted', "{$consignment->product_name} didiskon {$percent}%", "{$seller->name} menurunkan harganya sampai akhir hari ini.");

        return back()->with('success', "Diskon {$percent}% berlaku sampai akhir hari ini.");
    }

    public function leftovers(Request $request, StoreConsignment $consignment): RedirectResponse
    {
        $seller = $this->owner($request, $consignment);
        $count = StoreConsignments::returnLeftovers($consignment);

        if ($count > 0) {
            $this->notify($consignment, 'returned', 'Ambil sisa titipanmu', "{$consignment->product_name} {$count} pcs di {$seller->name}.");
        }

        return back()->with('success', 'Sisa barang dikembalikan ke penitip.');
    }

    /**
     * @return array{product_name: string, price: int, daily_quantity: int, commission_rate: int, unsold: string}
     */
    private function terms(Request $request): array
    {
        $validated = $request->validate([
            'product_name' => ['required', 'string', 'max:100'],
            'price' => ['required', 'integer', 'min:100', 'max:10000000'],
            'daily_quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'commission_rate' => ['required', 'integer', 'min:0', 'max:50'],
            'unsold' => ['required', 'in:return,discount'],
        ], ['product_name.required' => 'Isi nama produk.', 'price.*' => 'Harga minimal Rp 100.', 'daily_quantity.*' => 'Isi jumlah per hari.']);

        return [
            'product_name' => trim($validated['product_name']),
            'price' => (int) $validated['price'],
            'daily_quantity' => (int) $validated['daily_quantity'],
            'commission_rate' => (int) $validated['commission_rate'],
            'unsold' => $validated['unsold'],
        ];
    }

    /**
     * @return Builder<User>
     */
    private function people(Request $request, string $type): Builder
    {
        $position = $type === StoreConsignment::STUDENT ? Position::STUDENT : Position::TEACHER;

        return User::query()
            ->whereKeyNot($request->user()?->id)
            ->whereIn('role', [UserRole::Buyer, UserRole::Seller])
            ->whereHas('position', fn (Builder $query) => $query->where('code', $position))
            ->where(fn (Builder $query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    private function owner(Request $request, StoreConsignment $consignment): User
    {
        /** @var User $seller */
        $seller = $request->user();

        abort_unless($consignment->seller_id === $seller->id, 403);

        return $seller;
    }

    private function sendOffer(StoreConsignment $consignment, User $seller): void
    {
        $this->notify($consignment, 'offered', "{$seller->name} mengirim perjanjian titip", "{$consignment->product_name}. Buka untuk menyetujui atau menolak.");
    }

    private function notify(StoreConsignment $consignment, string $event, string $title, string $description): void
    {
        if ($consignment->consignor_id === null) {
            return;
        }

        NotificationDispatch::toUser(
            $consignment->consignor_id,
            'product',
            "store-consignment:{$consignment->id}:{$event}:".now()->getTimestampMs(),
            ['title' => $title, 'description' => $description, 'href' => route('consignments.index', [], false)],
        );
    }
}
