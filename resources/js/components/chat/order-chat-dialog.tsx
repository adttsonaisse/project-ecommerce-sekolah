import { Link, usePage } from '@inertiajs/react';
import { ExternalLink, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { OrderChatPanel } from '@/components/chat/order-chat-panel';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { setChatUnreadCount } from '@/hooks/use-chat-unread';
import { getCsrfHeaders } from '@/lib/csrf';
import { show as chatShow } from '@/routes/chats';
import { open as openOrderChat } from '@/routes/orders/chat';
import type { ChatConversation, ChatMessage } from '@/types/chat';

export type OrderChatDialogTarget = {
    orderId: number;
    orderCode: string;
    sellerId: number;
    counterpartName: string;
    counterpartRole: string;
};

type OrderChatDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    target: OrderChatDialogTarget | null;
    onConversationLoaded?: (conversation: ChatConversation) => void;
};

export function OrderChatDialog({
    open,
    onOpenChange,
    target,
    onConversationLoaded,
}: OrderChatDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="gap-0 overflow-hidden p-0 max-sm:gap-0 max-sm:px-0 max-sm:pb-0 sm:max-w-2xl">
                {open && target && (
                    <OrderChatDialogBody
                        key={`${target.orderId}-${target.sellerId}`}
                        target={target}
                        onConversationLoaded={onConversationLoaded}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function OrderChatDialogBody({
    target,
    onConversationLoaded,
}: {
    target: OrderChatDialogTarget;
    onConversationLoaded?: (conversation: ChatConversation) => void;
}) {
    const { auth } = usePage().props;
    const currentUserId = auth.user?.id ?? 0;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [conversation, setConversation] = useState<ChatConversation | null>(
        null,
    );
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    useEffect(() => {
        const controller = new AbortController();

        fetch(
            openOrderChat.url({
                order: target.orderId,
                seller: target.sellerId,
            }),
            {
                method: 'POST',
                credentials: 'same-origin',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...getCsrfHeaders(),
                },
            },
        )
            .then(async (response) => {
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                return (await response.json()) as {
                    conversation: ChatConversation;
                    messages: ChatMessage[];
                    unread_count?: number;
                };
            })
            .then((data) => {
                setConversation(data.conversation);
                setMessages(data.messages);
                setLoading(false);

                if (typeof data.unread_count === 'number') {
                    setChatUnreadCount(data.unread_count);
                }

                onConversationLoaded?.(data.conversation);
            })
            .catch((err: unknown) => {
                if (err instanceof DOMException && err.name === 'AbortError') {
                    return;
                }

                setError(
                    'Tidak dapat membuka chat pesanan. Silakan muat ulang halaman dan coba lagi.',
                );
                setLoading(false);
            });

        return () => {
            controller.abort();
        };
    }, [target.orderId, target.sellerId, onConversationLoaded]);

    return (
        <>
            <div className="border-b border-line px-5 pt-4 pb-4 sm:px-7 sm:pt-7">
                <ModalHead
                    icon={MessageCircle}
                    aside={
                        conversation && (
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="hidden h-9 text-xs sm:inline-flex"
                            >
                                <Link href={chatShow(conversation.id)}>
                                    <ExternalLink
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Halaman penuh
                                </Link>
                            </Button>
                        )
                    }
                >
                    <DialogTitle>
                        Chat {target.counterpartRole.toLowerCase()}:{' '}
                        {target.counterpartName}
                    </DialogTitle>
                    <DialogDescription>
                        Pesanan {target.orderCode}
                    </DialogDescription>
                </ModalHead>
            </div>

            {loading ? (
                <div className="flex h-[28rem] flex-col items-center justify-center gap-3 bg-white">
                    <Spinner className="size-6 text-brand" />
                    <p className="text-sm text-subtle">
                        Membuka ruang chat pesanan...
                    </p>
                </div>
            ) : error || !conversation ? (
                <div className="flex h-60 flex-col items-center justify-center gap-2 bg-white px-6 text-center">
                    <p className="text-sm font-medium text-[#B91C1C]">
                        {error ?? 'Ruang chat tidak ditemukan.'}
                    </p>
                </div>
            ) : (
                <OrderChatPanel
                    key={conversation.id}
                    conversation={conversation}
                    initialMessages={messages}
                    currentUserId={currentUserId}
                    compact
                />
            )}
        </>
    );
}
