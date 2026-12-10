<?php

namespace App\Http\Controllers;

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\SchoolMember;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use App\Support\ConsignmentTransitionService;
use App\Support\NotificationDispatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class PicketCounterController extends Controller
{
    /**
     * Buyers to attach to a counter sale, by name or NIS/NIP.
     */
    public function buyers(Request $request): JsonResponse
    {
        $query = trim((string) $request->string('q'));

        if (mb_strlen($query) < 2) {
            return response()->json(['buyers' => []]);
        }

        $like = '%'.addcslashes($query, '%_\\').'%';

        $buyers = User::query()
            ->with(['schoolClass:id,name', 'position:id,name'])
            ->where('role', UserRole::Buyer)
            ->where(fn ($match) => $match
                ->where('name', 'like', $like)
                ->orWhereIn('id', SchoolMember::query()
                    ->whereNotNull('user_id')
                    ->where('identity_number', 'like', $like)
                    ->select('user_id')))
            ->orderBy('name')
            ->limit(8)
            ->get();
        $numbers = SchoolMember::query()
            ->whereIn('user_id', $buyers->modelKeys())
            ->pluck('identity_number', 'user_id');

        return response()->json([
            'buyers' => $buyers->map(fn (User $buyer): array => [
                'id' => $buyer->id,
                'name' => $buyer->name,
                'meta' => collect([
                    $buyer->schoolClass->name ?? $buyer->position?->name,
                    $numbers->get($buyer->id),
                ])->filter()->implode(' · '),
            ])->values(),
        ]);
    }

    public function pause(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'duration' => ['required', 'in:30m,today,manual'],
            'message' => ['nullable', 'string', 'max:255'],
        ]);

        /** @var User $picket */
        $picket = $request->user();

        $picket->upJurusan?->pauseSales(match ($validated['duration']) {
            '30m' => now()->addMinutes(30),
            'today' => Carbon::now('Asia/Jakarta')->endOfDay()->utc(),
            default => null,
        }, $validated['message'] ?? null);

        return back()->with('success', 'Pesanan online dijeda.');
    }

    public function resume(Request $request): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        $picket->upJurusan?->resumeSales();

        return back()->with('success', 'Pesanan online dibuka lagi.');
    }

    /**
     * Sends goods back to their owner instead of putting them on sale.
     */
    public function returnGoods(Request $request, UpJurusanConsignment $consignment): RedirectResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        abort_unless($consignment->up_jurusan_id === $picket->up_jurusan_id, 403);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:450'],
        ]);

        DB::transaction(fn () => ConsignmentTransitionService::returnGoods($consignment, $validated['reason'], $picket));

        $consignment->load(['product:id,name', 'variant:id,name', 'upJurusan:id,name,admin_jurusan_id']);

        $notify = fn (int $userId, string $href) => NotificationDispatch::toUser(
            $userId,
            NotificationType::Stock->value,
            "consignment-returned:{$consignment->id}:".now()->timestamp,
            [
                'title' => 'Barang titipan dikembalikan',
                'description' => "{$consignment->displayName()} di {$consignment->upJurusan->name}: {$validated['reason']}",
                'href' => $href,
            ],
        );

        $notify($consignment->seller_id, route('seller.consignments.index', [], false));
        $notify($consignment->upJurusan->admin_jurusan_id, route('admin-jurusan.consignments.show', $consignment, false));

        return to_route('picket.receiving')
            ->with('success', 'Barang dikembalikan. Penitip dan admin jurusan sudah diberi tahu.');
    }
}
