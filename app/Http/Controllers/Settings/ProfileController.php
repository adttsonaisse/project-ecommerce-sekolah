<?php

namespace App\Http\Controllers\Settings;

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\CartItem;
use App\Models\NotificationPreference;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\SellerApplication;
use App\Models\UpJurusan;
use App\Models\User;
use App\Models\Wishlist;
use App\Support\ActorLifecycle;
use App\Support\SellerReportInsights;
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
            'profileContext' => $this->profileContext($user),
        ]);
    }

    /**
     * Read-only context for the SmeCart settings frame: the store a seller
     * was approved with, their class and how buyers pick up and pay.
     *
     * @return array{class: string|null, sales_pause: array{until: string|null, message: string|null}|null, open_orders: int, store: array{name: string, description: string|null}|null, slots: list<array{key: string, label: string, share: int}>|null, payment_methods: list<string>, notifications: array<string, bool>, up_jurusan: array{id: int, name: string, assigned_since: string|null}|null, position: string|null, identity_number: string|null}
     */
    private function profileContext(User $user): array
    {
        $isSeller = $user->role === UserRole::Seller;
        $isPicket = $user->role === UserRole::PicketOfficer;
        $isAdminJurusan = $user->role === UserRole::AdminJurusan;
        $application = $isSeller
            ? $user->sellerApplications()->where('status', SellerApplication::APPROVED)->latest('reviewed_at')->first()
            : null;

        if ($isPicket) {
            $user->loadMissing([
                'upJurusan:id,name',
                'position:id,name',
                'schoolMember:id,user_id,identity_number',
            ]);
        }

        $managedUpJurusan = $isAdminJurusan
            ? UpJurusan::query()
                ->with('picketOfficers:id,name,email,up_jurusan_id')
                ->where('admin_jurusan_id', $user->id)
                ->first(['id', 'name', 'description', 'admin_jurusan_id', 'created_at'])
            : null;

        return [
            'class' => $user->schoolClass?->name,
            'sales_pause' => $isSeller ? $user->salesPausePayload() : null,
            'open_orders' => $isSeller ? $this->openOrderCount($user) : 0,
            'store' => $application ? [
                'name' => $application->store_name,
                'description' => $application->product_plan,
            ] : null,
            'slots' => $isSeller
                ? array_values(array_filter(
                    (new SellerReportInsights($user, 'month'))->slots()['items'],
                    fn (array $slot) => in_array($slot['key'], ['break_1', 'break_2', 'after'], true),
                ))
                : null,
            'payment_methods' => array_map(fn (PaymentMethod $method) => $method->label(), PaymentMethod::cases()),
            'notifications' => NotificationPreference::inAppMap($user->id),
            'up_jurusan' => $isPicket && $user->upJurusan ? [
                'id' => $user->upJurusan->id,
                'name' => $user->upJurusan->name,
                'description' => null,
                'assigned_since' => $user->created_at?->toIso8601String(),
                'picket_officer_name' => null,
                'picket_officer_email' => null,
            ] : ($managedUpJurusan !== null ? [
                'id' => $managedUpJurusan->id,
                'name' => $managedUpJurusan->name,
                'description' => $managedUpJurusan->description,
                'assigned_since' => $managedUpJurusan->created_at?->toIso8601String(),
                'picket_officer_name' => $managedUpJurusan->picketOfficers->first()?->name,
                'picket_officer_email' => $managedUpJurusan->picketOfficers->first()?->email,
            ] : null),
            'position' => $isPicket ? $user->position?->name : null,
            'identity_number' => $isPicket ? $user->schoolMember?->identity_number : null,
        ];
    }

    private function openOrderCount(User $seller): int
    {
        return OrderItem::query()
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->whereNotIn('status', [OrderItemStatus::Completed->value, OrderItemStatus::Cancelled->value])
            ->distinct('order_id')
            ->count('order_id');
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
