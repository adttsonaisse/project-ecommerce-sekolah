<?php

namespace App\Http\Controllers\Settings;

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\User;
use App\Models\Wishlist;
use App\Support\ActorLifecycle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        $user = $request->user();

        if ($user->role === UserRole::Buyer) {
            return Inertia::render('account/index', [
                'status' => $request->session()->get('status'),
                'accountSummary' => $this->accountSummary($user),
            ]);
        }

        return Inertia::render('settings/profile', [
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * @return array{cart_count:int,wishlist_count:int,orders_total:int,orders_by_status:array{unpaid:int,packing:int,shipping:int,done:int}}
     */
    private function accountSummary(User $user): array
    {
        // No try/catch here by design: query failures must surface to the
        // centralized exception handler instead of being silently replaced
        // with zeroes that mislead the account page.
        return [
            'cart_count' => CartItem::query()->where('user_id', $user->id)->count(),
            'wishlist_count' => Wishlist::query()->where('user_id', $user->id)->count(),
            'orders_total' => (int) Order::query()->where('user_id', $user->id)->count(),
            'orders_by_status' => [
                'unpaid' => (int) Order::query()->where('user_id', $user->id)
                    ->where('payment_status', PaymentStatus::Unpaid->value)->count(),
                'packing' => (int) OrderItem::query()
                    ->whereHas('order', fn ($q) => $q->where('user_id', $user->id))
                    ->where('status', OrderItemStatus::Packed->value)->count(),
                'shipping' => (int) OrderItem::query()
                    ->whereHas('order', fn ($q) => $q->where('user_id', $user->id))
                    ->where('status', OrderItemStatus::Sent->value)->count(),
                'done' => (int) Order::query()->where('user_id', $user->id)
                    ->where('status', OrderStatus::Completed->value)->count(),
            ],
        ];
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        $request->user()->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $request->user();

        ActorLifecycle::assertCanDeleteAccount($user);
        $this->authorize('delete', $user);

        DB::transaction(static function () use ($user): void {
            Auth::logout();
            $user->delete();
        });

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
