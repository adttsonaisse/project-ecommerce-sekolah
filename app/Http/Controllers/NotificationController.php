<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use App\Models\NotificationDismissal;
use App\Models\NotificationPreference;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Response;

class NotificationController extends Controller
{
    /**
     * Display paginated notification center page.
     */
    public function index(Request $request): RedirectResponse|Response
    {
        $user = $request->user();

        if (! $user) {
            return redirect()->route('login');
        }

        $allowedFilters = ['all', 'unread', 'read', 'order', 'stock', 'product', 'review', 'payment', 'system'];
        $rawFilter = $request->query('filter', 'all');
        $filter = is_string($rawFilter) && in_array($rawFilter, $allowedFilters, true) ? $rawFilter : 'all';

        $query = Notification::query()
            ->where('user_id', $user->id)
            ->orderBy('created_at', 'desc');

        // Apply filters
        match ($filter) {
            'unread' => $query->unread()->active(),
            'read' => $query->read()->active(),
            default => $query->active(),
        };

        // Filter by type if specified ('promotion' tidak ada: tak ada pengirimnya).
        if (in_array($filter, ['order', 'stock', 'product', 'review', 'payment', 'system'])) {
            $query->where('type', $filter);
        }

        $notifications = $query->paginate(20)->withQueryString();

        return inertia('Notifications/index', [
            'notifications' => $this->transformNotifications($notifications->items()),
            'meta' => [
                'current_page' => (int) $notifications->currentPage(),
                'last_page' => (int) $notifications->lastPage(),
                'per_page' => (int) $notifications->perPage(),
                'total' => (int) $notifications->total(),
                'from' => (int) $notifications->firstItem(),
                'to' => (int) $notifications->lastItem(),
            ],
            'filter' => $filter,
            'counts' => $this->counts($user->id),
            'preferences' => NotificationPreference::inAppMap($user->id),
            'lowStockThreshold' => Product::LOW_STOCK_THRESHOLD,
        ]);
    }

    /**
     * Active notification totals for the filter tabs.
     *
     * @return array<string, int>
     */
    private function counts(int $userId): array
    {
        $byType = Notification::query()
            ->where('user_id', $userId)
            ->active()
            ->selectRaw('type, count(*) as aggregate')
            ->groupBy('type')
            ->pluck('aggregate', 'type');

        $counts = [
            'all' => (int) $byType->sum(),
            'unread' => Notification::countUnreadForUser($userId),
        ];
        foreach (NotificationPreference::TYPES as $type) {
            $counts[$type] = (int) ($byType[$type] ?? 0);
        }

        return $counts;
    }

    /**
     * Mark a specific notification as read.
     */
    public function markAsRead(Request $request, string $key): RedirectResponse
    {
        abort_if(strlen($key) > 255, 404);

        $notification = Notification::where('user_id', $request->user()?->id)
            ->where('key', $key)
            ->firstOrFail();

        $notification->markAsRead();

        return back();
    }

    /**
     * Mark all notifications as read for current user.
     */
    public function markAllAsRead(Request $request): RedirectResponse
    {
        Notification::where('user_id', $request->user()?->id)
            ->unread()
            ->active()
            ->update(['read_at' => now()]);

        return back();
    }

    /**
     * Mark selected notifications as read (batch operation).
     */
    public function batchMarkAsRead(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'keys' => ['required', 'array', 'max:50'],
            'keys.*' => ['string', 'max:255'],
        ]);

        /** @var list<string> $keys */
        $keys = $validated['keys'];

        Notification::where('user_id', $request->user()?->id)
            ->whereIn('key', $keys)
            ->unread()
            ->active()
            ->update(['read_at' => now()]);

        return back();
    }

    /**
     * Dismiss (archive) a specific notification.
     *
     * The response is always a success redirect, whether or not an owned
     * persisted notification existed: distinguishing the two would leak
     * other users' notification keys through status codes.
     */
    public function dismiss(Request $request, string $key): RedirectResponse
    {
        if (strlen($key) > 255) {
            return back()->with('toast', ['type' => 'success', 'message' => 'Notifikasi dihapus']);
        }

        $userId = (int) $request->user()?->id;

        $notification = Notification::where('user_id', $userId)
            ->where('key', $key)
            ->active()
            ->first();

        if ($notification !== null) {
            NotificationDismissal::firstOrCreate([
                'user_id' => $userId,
                'key' => $key,
            ]);

            $notification->markAsDismissed();
        }

        return back()->with('toast', ['type' => 'success', 'message' => 'Notifikasi dihapus']);
    }

    /**
     * Restore dismissed notification from archive.
     */
    public function restore(Request $request, string $key): RedirectResponse
    {
        abort_if(strlen($key) > 255, 404);

        NotificationDismissal::where('user_id', $request->user()?->id)
            ->where('key', $key)
            ->delete();

        Notification::where('user_id', $request->user()?->id)
            ->where('key', $key)
            ->whereNotNull('dismissed_at')
            ->get()
            ->each(fn (Notification $notification) => $notification->update([
                'dismissed_at' => null,
            ]));

        return back()->with('toast', ['type' => 'success', 'message' => 'Notifikasi dipulihkan']);
    }

    /**
     * Get recent notifications for dropdown (max 10).
     */
    public function getRecent(Request $request): JsonResponse
    {
        $notifications = Notification::where('user_id', $request->user()?->id)
            ->active()
            ->orderBy('created_at', 'desc')
            ->limit(10)
            ->get();

        return response()->json([
            'data' => $this->transformNotificationsCollection($notifications),
        ]);
    }

    /**
     * Get unread count for header badge.
     */
    public function unreadCount(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user();

        abort_unless($user instanceof User, 401);

        return response()->json([
            'data' => Notification::countUnreadForUser($user->id),
        ]);
    }

    /**
     * Transform paginated collection for frontend.
     *
     * @param  array<int, Notification>  $notifications
     * @return array<int, array<string, mixed>>
     */
    private function transformNotifications(array $notifications): array
    {
        return collect($notifications)->map(function (Notification $notification) {
            return [
                'id' => $notification->id,
                'key' => $notification->key,
                'type' => $notification->type,
                'title' => $notification->title,
                'description' => $notification->description,
                'href' => $notification->href,
                'is_read' => $notification->read_at !== null,
                'is_dismissed' => $notification->dismissed_at !== null,
                'created_at' => $notification->created_at->toISOString(),
                'data' => $notification->data,
            ];
        })->toArray();
    }

    /**
     * Transform collection for dropdown (no pagination).
     *
     * @param  Collection<int, Notification>  $collection
     * @return array<int, array<string, mixed>>
     */
    private function transformNotificationsCollection(Collection $collection): array
    {
        return $collection->map(function (Notification $notification) {
            return [
                'key' => $notification->key,
                'type' => $notification->type,
                'title' => $notification->title,
                'description' => $notification->description,
                'href' => $notification->href,
                'is_read' => $notification->read_at !== null,
                'created_at' => $notification->created_at->toISOString(),
            ];
        })->toArray();
    }
}
