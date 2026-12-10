<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\ChatBlock;
use App\Models\OrderConversation;
use App\Models\User;
use App\Models\UserReport;
use App\Support\NotificationDispatch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * What one person can do about a chat: mute it, mark it as done, report
 * the other person, or block them.
 */
class ChatModerationController extends Controller
{
    public function mute(Request $request, OrderConversation $conversation): RedirectResponse
    {
        $user = $this->participant($request, $conversation);
        $muted = $request->validate(['muted' => ['required', 'boolean']])['muted'];

        $conversation->forceFill([
            $conversation->mutedColumnFor($user) => $muted ? now() : null,
        ])->save();

        return back()->with('success', $muted ? 'Chat dibisukan.' : 'Notifikasi chat dinyalakan lagi.');
    }

    public function resolve(Request $request, OrderConversation $conversation): RedirectResponse
    {
        $user = $this->participant($request, $conversation);

        abort_unless($conversation->seller_id === $user->id, 403);

        $resolved = $request->validate(['resolved' => ['required', 'boolean']])['resolved'];

        $conversation->forceFill(['resolved_at' => $resolved ? now() : null])->save();

        return back()->with('success', $resolved ? 'Chat ditandai selesai.' : 'Chat dibuka lagi.');
    }

    public function block(Request $request, OrderConversation $conversation): RedirectResponse
    {
        $user = $this->participant($request, $conversation);
        $blocked = $request->validate(['blocked' => ['required', 'boolean']])['blocked'];
        $pair = [
            'blocker_id' => $user->id,
            'blocked_id' => $conversation->otherParticipantId($user->id),
        ];

        if ($blocked) {
            ChatBlock::query()->firstOrCreate($pair);
        } else {
            ChatBlock::query()->where($pair)->delete();
        }

        return back()->with('success', $blocked
            ? 'Pengguna diblokir. Kalian tidak bisa saling mengirim pesan.'
            : 'Blokir dibuka.');
    }

    public function report(Request $request, OrderConversation $conversation): RedirectResponse
    {
        $user = $this->participant($request, $conversation);
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ], ['reason.required' => 'Tulis alasan laporanmu.']);

        $report = UserReport::query()->create([
            'reporter_id' => $user->id,
            'reported_id' => $conversation->otherParticipantId($user->id),
            'order_conversation_id' => $conversation->id,
            'reason' => $validated['reason'],
        ]);

        NotificationDispatch::toRole(UserRole::Admin->value, 'system', "user-report:{$report->id}", [
            'title' => 'Laporan pengguna baru',
            'description' => "{$user->name} melaporkan {$report->reported->name} dari chat.",
            'href' => route('admin.sanctions.index', absolute: false).'#laporan',
        ]);

        return back()->with('success', 'Laporan terkirim ke admin SmeCart.');
    }

    private function participant(Request $request, OrderConversation $conversation): User
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless($conversation->involves($user), 403);

        return $user;
    }
}
