<?php

namespace App\Http\Controllers;

use App\Enums\FeedbackType;
use App\Jobs\SendFeedbackToTelegram;
use App\Models\AppFeedback;
use App\Models\User;
use App\Support\FeedbackPrompts;
use App\Support\Telegram;
use App\Support\UploadedMedia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Anyone signed in telling us what they think of the app. Answers JSON so the
 * page underneath, and whatever is being typed on it, stays as it is.
 */
class FeedbackController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['nullable', Rule::enum(FeedbackType::class)],
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'message' => ['nullable', 'required_without:rating', 'string', 'max:1000'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'anonymous' => ['required', 'boolean'],
            'page' => ['nullable', 'string', 'max:100', 'regex:#^[\w/-]+$#'],
            'device' => ['nullable', Rule::in(['phone', 'computer'])],
            'trigger' => ['nullable', Rule::in(array_keys(FeedbackPrompts::QUESTIONS))],
        ], [
            'message.required_without' => 'Tulis masukanmu dulu, atau beri penilaian.',
            'photo.*' => 'Pakai foto JPG, PNG, atau WebP, maksimal 5 MB.',
        ]);

        /** @var User $user */
        $user = $request->user();
        $photo = $request->file('photo');

        $feedback = AppFeedback::query()->create([
            ...array_intersect_key($validated, array_flip(['type', 'rating', 'message', 'page', 'device', 'trigger'])),
            // "Without a name" means we really do not keep whose it is.
            'user_id' => $request->boolean('anonymous') ? null : $user->id,
            'role' => $user->role,
            'photo_path' => $photo === null ? null : UploadedMedia::store($photo, 'feedback'),
        ]);

        FeedbackPrompts::remember($user);

        if (Telegram::isConfigured()) {
            SendFeedbackToTelegram::dispatch($feedback->id);
        }

        return response()->json(['message' => 'Terima kasih! Masukanmu sudah terkirim.'], 201);
    }

    /** Stop the popup for this person; the button keeps working. */
    public function mute(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->forceFill(['feedback_muted' => true])->saveQuietly();

        return response()->json(['message' => 'Oke, popup ini tidak akan muncul lagi.']);
    }
}
