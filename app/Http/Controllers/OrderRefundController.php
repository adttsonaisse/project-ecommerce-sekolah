<?php

namespace App\Http\Controllers;

use App\Models\OrderItem;
use App\Models\User;
use App\Support\Refunds;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class OrderRefundController extends Controller
{
    public function store(Request $request, OrderItem $orderItem): RedirectResponse
    {
        $this->authorizeBuyer($request, $orderItem);

        Refunds::request($orderItem, $this->reason($request));

        return back()->with('success', 'Permintaan uang kembali terkirim.');
    }

    public function destroy(Request $request, OrderItem $orderItem): RedirectResponse
    {
        $this->authorizeBuyer($request, $orderItem);

        Refunds::withdraw($orderItem);

        return back()->with('success', 'Permintaan uang kembali dibatalkan.');
    }

    public function escalate(Request $request, OrderItem $orderItem): RedirectResponse
    {
        $this->authorizeBuyer($request, $orderItem);

        Refunds::escalate($orderItem);

        return back()->with('success', 'Admin akan memeriksa permintaanmu.');
    }

    public function pay(Request $request, OrderItem $orderItem): RedirectResponse
    {
        $user = $this->authorizeSeller($request, $orderItem);
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);

        $amount = Refunds::pay($orderItem, $user, $validated['reason'] ?? null);

        return back()->with('success', 'Uang kembali '.Refunds::rupiah($amount).' tercatat.');
    }

    public function reject(Request $request, OrderItem $orderItem): RedirectResponse
    {
        $this->authorizeSeller($request, $orderItem);

        Refunds::reject($orderItem, $this->reason($request));

        return back()->with('success', 'Permintaan uang kembali ditolak.');
    }

    public function adminApprove(Request $request, OrderItem $orderItem): RedirectResponse
    {
        Refunds::decide($orderItem, true, $this->reason($request));

        return back()->with('success', 'Penjual diminta mengembalikan uang.');
    }

    public function adminReject(Request $request, OrderItem $orderItem): RedirectResponse
    {
        Refunds::decide($orderItem, false, $this->reason($request));

        return back()->with('success', 'Permintaan uang kembali ditolak.');
    }

    private function reason(Request $request): string
    {
        return trim($request->validate(['reason' => ['required', 'string', 'max:500']], ['reason.required' => 'Tulis alasannya.'])['reason']);
    }

    private function authorizeBuyer(Request $request, OrderItem $orderItem): void
    {
        abort_unless($orderItem->order->user_id === $request->user()?->id, 404);
    }

    private function authorizeSeller(Request $request, OrderItem $orderItem): User
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless(Refunds::isHandledBy($user, $orderItem), 403);

        return $user;
    }
}
