import { Link, usePage } from '@inertiajs/react';
import { ExternalLink, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { OrderChatPanel } from '@/components/chat/order-chat-panel';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
            <DialogContent className="gap-0 overflow-hidden border-[#E6E2D8] p-0 sm:max-w-2xl">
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
            <DialogHeader className="border-b border-[#E6E2D8] bg-white px-5 py-3.5 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                    <div>
                        <DialogTitle className="flex items-center gap-2 text-base text-[#111827]">
                            <MessageCircle
                                className="size-4 text-[#0059B8]"
                                aria-hidden="true"
                            />
                            Chat {target.counterpartRole}:{' '}
                            {target.counterpartName}
                        </DialogTitle>
                        <DialogDescription className="mt-0.5 text-xs text-[#57534E]">
                            Pesanan {target.orderCode}
                        </DialogDescription>
                    </div>
                    {conversation && (
                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-[#0059B8] hover:bg-[#EDF4FC] hover:text-[#004999]"
                        >
                            <Link href={chatShow(conversation.id)}>
                                <ExternalLink
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Halaman Penuh
                            </Link>
                        </Button>
                    )}
                </div>
            </DialogHeader>

            {loading ? (
                <div className="flex h-[28rem] flex-col items-center justify-center gap-3 bg-[#FAF9F6]">
                    <Spinner className="size-6 text-[#0059B8]" />
                    <p className="text-sm text-[#57534E]">
                        Membuka ruang chat pesanan...
                    </p>
                </div>
            ) : error || !conversation ? (
                <div className="flex h-60 flex-col items-center justify-center gap-2 bg-[#FAF9F6] px-6 text-center">
                    <p className="text-sm font-medium text-[#991B1B]">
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
