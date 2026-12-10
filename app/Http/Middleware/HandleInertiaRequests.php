<?php

namespace App\Http\Middleware;

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Notification;
use App\Models\NotificationDismissal;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use App\Services\OrderChatService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /** Request attribute a controller can fill so the admin jurusan header skips its own queries. */
    private const ADMIN_JURUSAN_HEADER = 'smecart.admin_jurusan_header';

    /**
     * Lets a controller that already loaded the admin's UP hand its name and
     * pending consignment count to the sidebar header for this request.
     */
    public static function rememberAdminJurusanHeader(Request $request, ?string $upJurusanName, int $pendingConsignmentsCount): void
    {
        $request->attributes->set(self::ADMIN_JURUSAN_HEADER, [
            'upJurusanName' => $upJurusanName,
            'pendingConsignmentsCount' => $pendingConsignmentsCount,
        ]);
    }

    private const HEADER_NOTIFICATION_LIMIT = 10; // Reduced from 50 to match dropdown limit requirement

    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/server-side-setup#asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $cachedNotifications = null;
        $notificationsFor = function (User $user) use (&$cachedNotifications): array {
            if ($cachedNotifications === null) {
                $cachedNotifications = $this->persistedNotificationsFor($user);
            }

            return $cachedNotifications;
        };

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $this->authenticatedUserPayload($request),
            ],
            'notificationBadge' => fn () => $this->notificationBadge($request),
            'chatBadge' => fn () => $this->chatBadge($request),
            'adminHeader' => fn () => $this->adminHeader($request, $notificationsFor),
            'sellerHeader' => fn () => $this->sellerHeader($request, $notificationsFor),
            'adminJurusanHeader' => fn () => $this->adminJurusanHeader($request, $notificationsFor),
            'picketOfficerHeader' => fn () => $this->picketOfficerHeader($request, $notificationsFor),
            'buyerHeader' => fn () => $this->buyerHeader($request, $notificationsFor),
            'shoppingMode' => fn () => $this->shoppingMode($request),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
                'receipt_url' => $request->session()->get('receipt_url'),
                'import_summary' => $request->session()->get('import_summary'),
            ],
        ];
    }

    /**
     * Build the authenticated user payload shared with the client.
     *
     * Only a fixed allow-list of fields is shared instead of the whole model,
     * so attributes that are not explicitly requested never reach the client
     * (defense in depth on top of the model's hidden attributes).
     *
     * @return array{id: int, name: string, email: string, phone: string|null, role: string, avatar: string|null}|null
     */
    private function authenticatedUserPayload(Request $request): ?array
    {
        $user = $request->user();

        if (! $user) {
            return null;
        }

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role->value,
            'avatar' => $user->avatarUrl(),
        ];
    }

    /**
     * Get unread notification count for header badge.
     *
     * @return array{count: int}
     */
    private function notificationBadge(Request $request): array
    {
        $user = $request->user();

        if (! $user) {
            return ['count' => 0];
        }

        $count = Notification::where('user_id', $user->id)
            ->unread()
            ->active()
            ->whereNotIn('key', NotificationDismissal::query()
                ->where('user_id', $user->id)
                ->select('key'))
            ->count();

        return ['count' => (int) $count];
    }

    /**
     * Get unread order chat message count for buyer and seller navigation badges.
     *
     * @return array{unreadCount: int}
     */
    private function chatBadge(Request $request): array
    {
        $user = $request->user();

        if (! $user || ! in_array($user->role, [UserRole::Buyer, UserRole::Seller], true)) {
            return ['unreadCount' => 0];
        }

        return [
            'unreadCount' => app(OrderChatService::class)->unreadCountFor($user),
        ];
    }

    /**
     * @param  \Closure(User): array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>  $notificationsFor
     * @return array{notifications: array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>, supportEmail: string|null}|null
     */
    private function adminHeader(Request $request, \Closure $notificationsFor): ?array
    {
        /** @var User|null $admin */
        $admin = $request->user();

        if ($admin?->role !== UserRole::Admin) {
            return null;
        }

        return [
            'notifications' => $notificationsFor($admin),
            'supportEmail' => config('mail.from.address'),
        ];
    }

    /**
     * @param  \Closure(User): array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>  $notificationsFor
     * @return array{notifications: array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>, supportEmail: string|null}|null
     */
    private function sellerHeader(Request $request, \Closure $notificationsFor): ?array
    {
        /** @var User|null $seller */
        $seller = $request->user();

        if ($seller?->role !== UserRole::Seller) {
            return null;
        }

        $pendingOrdersCount = (int) OrderItem::query()
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->whereNotIn('status', [
                OrderItemStatus::Completed->value,
                OrderItemStatus::Cancelled->value,
            ])
            ->count();

        return [
            'notifications' => $notificationsFor($seller),
            'pendingOrdersCount' => $pendingOrdersCount,
            'supportEmail' => config('mail.from.address'),
        ];
    }

    /**
     * Latest persisted notifications addressed to the user, honouring their
     * dismissals - the single source of truth shared with /notifications.
     *
     * Dismissal keys are excluded via a SQL subquery instead of a separate
     * pluck + in-memory reject, keeping the header at a single round-trip.
     *
     * @return array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>
     */
    private function persistedNotificationsFor(User $user): array
    {
        return Notification::query()
            ->where('user_id', $user->id)
            ->active()
            ->whereNotIn('key', NotificationDismissal::query()
                ->where('user_id', $user->id)
                ->select('key'))
            ->orderBy('created_at', 'desc')
            ->limit(self::HEADER_NOTIFICATION_LIMIT)
            ->get([
                'key',
                'type',
                'title',
                'description',
                'href',
                'read_at',
                'created_at',
            ])
            ->map(fn (Notification $notification): array => $this->formatNotificationRow($notification))
            ->values()
            ->all();
    }

    /**
     * @return array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}
     */
    private function formatNotificationRow(Notification $notification): array
    {
        return [
            'key' => $notification->key,
            'type' => $notification->type,
            'title' => $notification->title,
            'description' => $notification->description,
            'href' => $notification->href,
            'is_read' => $notification->read_at !== null,
            'created_at' => $notification->created_at->toISOString(),
        ];
    }

    /**
     * @param  \Closure(User): array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>  $notificationsFor
     * @return array{notifications: array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>, supportEmail: string|null, upJurusanName: string|null, pendingConsignmentsCount: int}|null
     */
    private function adminJurusanHeader(Request $request, \Closure $notificationsFor): ?array
    {
        /** @var User|null $adminJurusan */
        $adminJurusan = $request->user();

        if ($adminJurusan?->role !== UserRole::AdminJurusan) {
            return null;
        }

        $remembered = $request->attributes->get(self::ADMIN_JURUSAN_HEADER);

        if (is_array($remembered)) {
            $upJurusanName = is_string($remembered['upJurusanName'] ?? null) ? $remembered['upJurusanName'] : null;
            $pendingConsignmentsCount = (int) ($remembered['pendingConsignmentsCount'] ?? 0);
        } else {
            $upJurusan = UpJurusan::query()
                ->where('admin_jurusan_id', $adminJurusan->id)
                ->select(['id', 'name'])
                ->withCount(['consignments as pending_consignments_count' => fn ($query) => $query
                    ->where('status', UpJurusanConsignmentStatus::PendingApproval),
                ])
                ->first();

            $upJurusanName = $upJurusan?->name;
            $pendingConsignmentsCount = (int) $upJurusan?->getAttribute('pending_consignments_count');
        }

        return [
            'notifications' => $notificationsFor($adminJurusan),
            'supportEmail' => config('mail.from.address'),
            'upJurusanName' => $upJurusanName,
            'pendingConsignmentsCount' => $pendingConsignmentsCount,
        ];
    }

    /**
     * @param  \Closure(User): array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>  $notificationsFor
     * @return array{notifications: array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>, supportEmail: string|null, upJurusanName: string|null, pendingReceivingCount: int}|null
     */
    private function picketOfficerHeader(Request $request, \Closure $notificationsFor): ?array
    {
        /** @var User|null $picket */
        $picket = $request->user();

        if ($picket?->role !== UserRole::PicketOfficer) {
            return null;
        }

        $picket->loadMissing('upJurusan:id,name');

        $pendingReceivingCount = $picket->up_jurusan_id !== null
            ? (int) UpJurusanConsignment::query()
                ->where('up_jurusan_id', $picket->up_jurusan_id)
                ->where('status', UpJurusanConsignmentStatus::Approved->value)
                ->whereColumn('received_quantity', '<', 'requested_quantity')
                ->count()
            : 0;

        return [
            'notifications' => $notificationsFor($picket),
            'supportEmail' => config('mail.from.address'),
            'upJurusanName' => $picket->upJurusan?->name,
            'pendingReceivingCount' => $pendingReceivingCount,
        ];
    }

    /**
     * Sellers may browse the storefront in an explicit "buyer mode" driven by
     * a session flag. The role itself never changes - only the UI does.
     */
    private function shoppingMode(Request $request): ?string
    {
        $user = $request->user();

        if ($user?->role !== UserRole::Seller) {
            return null;
        }

        return $request->session()->get('shopping_mode') === 'buyer' ? 'buyer' : null;
    }

    /**
     * @param  \Closure(User): array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>  $notificationsFor
     * @return array{id: int, cartItemsCount: int, activeOrdersCount: int, notifications: array<int, array{key: string, type: string, title: string, description: string|null, href: string, is_read: bool, created_at: string}>}|null
     */
    private function buyerHeader(Request $request, \Closure $notificationsFor): ?array
    {
        /** @var User|null $buyer */
        $buyer = $request->user();

        // Sellers share buyer capabilities, so they receive the same header
        // payload (cart count + transactional notifications) as buyers.
        if ($buyer?->role !== UserRole::Buyer && $buyer?->role !== UserRole::Seller) {
            return null;
        }

        return [
            'id' => $buyer->id,
            'cartItemsCount' => (int) CartItem::query()
                ->where('user_id', $buyer->id)
                ->count(),
            'activeOrdersCount' => (int) Order::query()
                ->where('user_id', $buyer->id)
                ->whereNotIn('status', [OrderStatus::Completed, OrderStatus::Cancelled])
                ->count(),
            'notifications' => $notificationsFor($buyer),
        ];
    }
}
