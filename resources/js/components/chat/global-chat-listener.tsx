import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import {
    getActiveChatConversationId,
    setChatUnreadCount,
} from '@/hooks/use-chat-unread';
import { getEcho } from '@/lib/echo';
import { show as chatShow } from '@/routes/chats';
import type { OrderMessageSentEvent } from '@/types/chat';

export function GlobalChatListener() {
    const { auth } = usePage().props;
    const userId = auth.user?.id;
    const role = auth.user?.role;
    const canChat = role === 'buyer' || role === 'seller';

    useEffect(() => {
        if (!userId || !canChat) {
            return;
        }

        const echo = getEcho();

        if (!echo) {
            return;
        }

        const channelName = `user.${userId}.chat`;
        const channel = echo.private(channelName);

        channel.listen(
            '.order-message.sent',
            (payload: OrderMessageSentEvent) => {
                setChatUnreadCount(payload.recipient_unread_count);

                window.dispatchEvent(
                    new CustomEvent('educart:chat-message', {
                        detail: payload,
                    }),
                );

                if (
                    !payload.muted &&
                    payload.message.sender_id !== userId &&
                    getActiveChatConversationId() !== payload.conversation_id
                ) {
                    const snippet =
                        payload.message.body.length > 72
                            ? `${payload.message.body.slice(0, 72)}...`
                            : payload.message.body;

                    toast.info(
                        `${payload.message.sender_name} (${payload.order_code})`,
                        {
                            description: snippet,
                            action: {
                                label: 'Buka Chat',
                                onClick: () => {
                                    router.visit(
                                        chatShow(payload.conversation_id),
                                    );
                                },
                            },
                        },
                    );
                }
            },
        );

        return () => {
            channel.stopListening('.order-message.sent');
            echo.leave(channelName);
        };
    }, [userId, canChat]);

    return null;
}
