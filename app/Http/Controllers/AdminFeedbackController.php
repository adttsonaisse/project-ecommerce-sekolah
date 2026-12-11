<?php

namespace App\Http\Controllers;

use App\Enums\FeedbackType;
use App\Enums\UserRole;
use App\Models\AppFeedback;
use App\Support\FeedbackPrompts;
use App\Support\TableDownload;
use App\Support\Telegram;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminFeedbackController extends Controller
{
    private const int PER_PAGE = 20;

    public function index(Request $request): Response
    {
        $filters = $this->filters($request);

        $types = AppFeedback::query()->toBase()->selectRaw('type, count(*) as total')->groupBy('type')->pluck('total', 'type');
        $ratings = AppFeedback::query()->toBase()->whereNotNull('rating')->selectRaw('rating, count(*) as total')->groupBy('rating')->pluck('total', 'rating');
        $roles = AppFeedback::query()->toBase()->selectRaw('role, count(*) as total, avg(rating) as average')->groupBy('role')->get()->keyBy('role');

        return Inertia::render('admin/feedback/index', [
            'filters' => $filters,
            'promptsEnabled' => FeedbackPrompts::enabled(),
            'telegramConnected' => Telegram::isConfigured(),
            'summary' => [
                'total' => (int) $types->sum(),
                'bugs' => (int) $types->get(FeedbackType::Bug->value, 0),
                'suggestions' => (int) $types->get(FeedbackType::Suggestion->value, 0),
                'criticisms' => (int) $types->get(FeedbackType::Criticism->value, 0),
                'ratings' => array_map(fn (int $rating): int => (int) $ratings->get($rating, 0), [1, 2, 3, 4, 5]),
            ],
            'roles' => array_map(fn (UserRole $role): array => [
                'value' => $role->value,
                'label' => AppFeedback::labelOf($role),
                'total' => (int) ($roles->get($role->value)->total ?? 0),
                'average' => isset($roles->get($role->value)->average) ? round((float) $roles->get($role->value)->average, 1) : null,
            ], [UserRole::Buyer, UserRole::Seller, UserRole::PicketOfficer, UserRole::AdminJurusan, UserRole::Admin]),
            'feedback' => $this->query($filters)
                ->paginate(self::PER_PAGE)
                ->onEachSide(1)
                ->withQueryString()
                ->through(fn (AppFeedback $feedback): array => [
                    'id' => $feedback->id,
                    'type' => $feedback->type?->value,
                    'type_label' => $feedback->typeLabel(),
                    'rating' => $feedback->rating,
                    'message' => $feedback->message,
                    'has_photo' => $feedback->photo_path !== null,
                    'name' => $feedback->user?->name,
                    'role' => $feedback->roleLabel(),
                    'class' => $feedback->user?->schoolClass?->name,
                    'page' => $feedback->page,
                    'device' => $feedback->device,
                    'created_at' => $feedback->created_at->toIso8601String(),
                ]),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $rows = $this->query($this->filters($request))
            ->get()
            ->map(fn (AppFeedback $feedback): array => [
                $feedback->created_at->timezone(TableDownload::TIMEZONE)->format('Y-m-d H:i'),
                $feedback->typeLabel(),
                $feedback->rating,
                $feedback->message,
                $feedback->user->name ?? 'Tanpa nama',
                $feedback->roleLabel(),
                $feedback->user?->schoolClass?->name,
                $feedback->page,
                match ($feedback->device) {
                    'phone' => 'HP',
                    'computer' => 'Komputer',
                    default => null,
                },
            ])
            ->all();

        return TableDownload::make(
            'kritik-saran',
            $request->string('format')->toString(),
            ['Waktu', 'Jenis', 'Penilaian', 'Isi', 'Nama', 'Peran', 'Kelas', 'Halaman', 'Perangkat'],
            array_values($rows),
        );
    }

    public function photo(AppFeedback $feedback): HttpResponse
    {
        abort_if($feedback->photo_path === null, 404);

        return MediaController::serve($feedback->photo_path);
    }

    public function prompts(Request $request): RedirectResponse
    {
        $enabled = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        FeedbackPrompts::setEnabled((bool) $enabled);

        return back()->with('success', $enabled ? 'Popup otomatis dinyalakan.' : 'Popup otomatis dimatikan.');
    }

    /**
     * @return array{type: string, role: string, q: string}
     */
    private function filters(Request $request): array
    {
        $type = $request->string('type')->toString();
        $role = $request->string('role')->toString();

        return [
            'type' => $type === 'rating' || FeedbackType::tryFrom($type) !== null ? $type : 'all',
            'role' => UserRole::tryFrom($role) === null ? 'all' : $role,
            'q' => $request->string('q')->trim()->limit(100, '')->toString(),
        ];
    }

    /**
     * @param  array{type: string, role: string, q: string}  $filters
     * @return Builder<AppFeedback>
     */
    private function query(array $filters): Builder
    {
        return AppFeedback::query()
            ->with('user.schoolClass')
            ->when($filters['type'] === 'rating', fn (Builder $query) => $query->whereNull('type'))
            ->when(! in_array($filters['type'], ['all', 'rating'], true), fn (Builder $query) => $query->where('type', $filters['type']))
            ->when($filters['role'] !== 'all', fn (Builder $query) => $query->where('role', $filters['role']))
            ->when($filters['q'] !== '', fn (Builder $query) => $query->where(fn (Builder $match) => $match
                ->where('message', 'like', '%'.$filters['q'].'%')
                ->orWhereHas('user', fn (Builder $user) => $user->where('name', 'like', '%'.$filters['q'].'%'))))
            ->latest()
            ->latest('id');
    }
}
