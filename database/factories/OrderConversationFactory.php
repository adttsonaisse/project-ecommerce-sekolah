<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrderConversation>
 */
class OrderConversationFactory extends Factory
{
    protected $model = OrderConversation::class;

    public function definition(): array
    {
        $buyer = User::factory()->create(['role' => UserRole::Buyer]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        return [
            'order_id' => Order::factory()->create(['user_id' => $buyer->id])->id,
            'buyer_id' => $buyer->id,
            'seller_id' => $seller->id,
            'last_message_at' => null,
        ];
    }
}
