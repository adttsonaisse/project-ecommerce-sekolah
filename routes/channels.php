<?php

use App\Models\OrderConversation;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function (User $user, int|string $id): bool {
    return $user->id === (int) $id;
});

Broadcast::channel('order-chat.{conversationId}', function (User $user, int|string $conversationId): bool {
    return OrderConversation::query()
        ->whereKey((int) $conversationId)
        ->where(fn ($query) => $query
            ->where('buyer_id', $user->id)
            ->orWhere('seller_id', $user->id))
        ->exists();
});

Broadcast::channel('user.{userId}.chat', function (User $user, int|string $userId): bool {
    return $user->id === (int) $userId;
});
