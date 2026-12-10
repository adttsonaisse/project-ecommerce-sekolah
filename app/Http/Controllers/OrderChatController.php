<?php

namespace App\Http\Controllers;

use App\Models\ChatBlock;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderMessage;
use App\Models\User;
use App\Services\OrderChatService;
use App\Support\UploadedMedia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class OrderChatController extends Controller
{
    public function index(Request $request, OrderChatService $chatService): Response
    {
        /** @var User $user */
        $user = $request->user();

        return Inertia::render('chats/index', [
            'conversations' => $this->conversationList($user, $chatService),
            'activeConversation' => null,
            'messages' => [],
            'profile' => null,
        ]);
    }

    public function show(
        Request $request,
        OrderConversation $conversation,
        OrderChatService $chatService,
    ): Response {
        /** @var User $user */
        $user = $request->user();

        abort_unless($conversation->involves($user), 403);

        $chatService->markAsRead($conversation, $user);

        return Inertia::render('chats/index', [
            'conversations' => $this->conversationList($user, $chatService),
            'activeConversation' => [
                ...$chatService->serializeConversation($conversation, $user, unreadCount: 0),
                'blocked' => ChatBlock::isBlocking($user->id, $conversation->otherParticipantId($user->id)),
            ],
            'messages' => $this->conversationMessages($conversation, $chatService),
            'profile' => $chatService->counterpartProfile($conversation),
        ]);
    }

    public function open(
        Request $request,
        Order $order,
        User $seller,
        OrderChatService $chatService,
    ): JsonResponse|RedirectResponse {
        /** @var User $user */
        $user = $request->user();

        $conversation = $chatService->openForOrderAndSeller($order, $seller, $user);

        if ($request->expectsJson()) {
            $chatService->markAsRead($conversation, $user);

            return response()->json([
                'conversation' => $chatService->serializeConversation($conversation, $user, unreadCount: 0),
                'messages' => $this->conversationMessages($conversation, $chatService),
                'unread_count' => $chatService->unreadCountFor($user),
            ]);
        }

        return to_route('chats.show', $conversation);
    }

    public function messages(
        Request $request,
        OrderConversation $conversation,
        OrderChatService $chatService,
    ): JsonResponse {
        /** @var User $user */
        $user = $request->user();

        abort_unless($conversation->involves($user), 403);

        $chatService->markAsRead($conversation, $user);

        return response()->json([
            'conversation' => $chatService->serializeConversation($conversation, $user, unreadCount: 0),
            'messages' => $this->conversationMessages($conversation, $chatService),
            'unread_count' => $chatService->unreadCountFor($user),
        ]);
    }

    public function storeMessage(
        Request $request,
        OrderConversation $conversation,
        OrderChatService $chatService,
    ): JsonResponse {
        /** @var User $user */
        $user = $request->user();

        abort_unless($conversation->involves($user), 403);

        if (ChatBlock::between($conversation->buyer_id, $conversation->seller_id)) {
            return response()->json([
                'message' => 'Pesan tidak bisa dikirim karena salah satu pihak memblokir chat ini.',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'body' => ['required', 'string', 'max:2000'],
            'photo' => ['nullable', ...UploadedMedia::IMAGE_RULES],
        ], [
            'body.required' => 'Pesan tidak boleh kosong.',
            'body.max' => 'Pesan maksimal 2000 karakter.',
            'photo.max' => 'Ukuran foto maksimal 2 MB.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first() ?: 'Pesan tidak valid.',
                'errors' => $validator->errors()->toArray(),
            ], 422);
        }

        /** @var array{body: string} $validated */
        $validated = $validator->validated();
        $body = trim($validated['body']);

        if ($body === '') {
            return response()->json([
                'message' => 'Pesan tidak boleh hanya berisi spasi.',
                'errors' => [
                    'body' => ['Pesan tidak boleh hanya berisi spasi.'],
                ],
            ], 422);
        }

        $photo = $request->file('photo');
        $message = $chatService->sendMessage(
            $conversation,
            $user,
            $body,
            $photo instanceof UploadedFile ? UploadedMedia::store($photo, 'chat') : null,
        );

        return response()->json([
            'message' => $chatService->serializeMessage($message),
        ], 201);
    }

    public function photo(
        Request $request,
        OrderConversation $conversation,
        OrderMessage $message,
    ): SymfonyResponse {
        /** @var User $user */
        $user = $request->user();

        abort_unless($conversation->involves($user), 403);
        abort_if($message->photo_path === null, 404);

        return MediaController::serve($message->photo_path);
    }

    public function markRead(
        Request $request,
        OrderConversation $conversation,
        OrderChatService $chatService,
    ): JsonResponse {
        /** @var User $user */
        $user = $request->user();

        abort_unless($conversation->involves($user), 403);

        $chatService->markAsRead($conversation, $user);

        return response()->json([
            'ok' => true,
            'unread_count' => $chatService->unreadCountFor($user),
        ]);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function conversationList(User $user, OrderChatService $chatService): array
    {
        $conversations = OrderConversation::query()
            ->where(fn ($query) => $query
                ->where('buyer_id', $user->id)
                ->orWhere('seller_id', $user->id))
            ->with([
                'order:id,code,status,payment_method,payment_status,pickup_method',
                'order.items:id,order_id,product_id,product_name,variant_name,quantity,subtotal,status',
                'order.items.product:id,seller_id',
                'buyer:id,name,class_id,avatar_path',
                'buyer.schoolClass:id,name',
                'seller:id,name,avatar_path',
                'latestMessage.sender:id,name',
            ])
            ->withCount([
                'messages as unread_count' => fn ($query) => $query
                    ->whereNull('read_at')
                    ->where('sender_id', '!=', $user->id),
            ])
            ->orderByRaw('COALESCE(last_message_at, created_at) DESC')
            ->get();

        return array_values($conversations
            ->map(fn (OrderConversation $conversation): array => $chatService->serializeConversation($conversation, $user))
            ->all());
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function conversationMessages(OrderConversation $conversation, OrderChatService $chatService): array
    {
        return array_values($conversation->messages()
            ->with('sender:id,name')
            ->latest('id')
            ->limit(200)
            ->get()
            ->reverse()
            ->map(fn (OrderMessage $message): array => $chatService->serializeMessage($message))
            ->all());
    }
}
