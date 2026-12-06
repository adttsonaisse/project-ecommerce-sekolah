<?php

namespace Database\Factories;

use App\Models\OrderConversation;
use App\Models\OrderMessage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrderMessage>
 */
class OrderMessageFactory extends Factory
{
    protected $model = OrderMessage::class;

    public function definition(): array
    {
        $conversation = OrderConversation::factory()->create();

        return [
            'conversation_id' => $conversation->id,
            'sender_id' => $conversation->buyer_id,
            'body' => fake()->sentence(),
            'read_at' => null,
        ];
    }
}
