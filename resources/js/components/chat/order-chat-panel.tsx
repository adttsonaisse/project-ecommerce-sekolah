import { Link } from '@inertiajs/react';
import {
    Check,
    CheckCheck,
    ExternalLink,
    MessageCircle,
    Send,
    Wifi,
    WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
    setActiveChatConversationId,
    setChatUnreadCount,
} from '@/hooks/use-chat-unread';
import { getCsrfHeaders } from '@/lib/csrf';
import { getEcho } from '@/lib/echo';
import { cn } from '@/lib/utils';
import { read as markChatRead } from '@/routes/chats';
import { store as storeChatMessage } from '@/routes/chats/messages';
import type {
    ChatConversation,
    ChatMessage,
    OrderMessageSentEvent,
    OrderMessagesReadEvent,
} from '@/types/chat';

type OrderChatPanelProps = {
    conversation: ChatConversation;
    initialMessages: ChatMessage[];
    currentUserId: number;
    onConversationActivity?: (
        conversationId: number,
        message: ChatMessage,
    ) => void;
    compact?: boolean;
    className?: string;
    quickReplies?: string[];
};

function formatMessageTime(value: string | null): string {
    if (!value) {
        return '';
    }

    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function formatDayLabel(value: string | null): string {
    if (!value) {
        return 'Hari ini';
    }

    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
        return 'Hari ini';
    }

    if (date.toDateString() === yesterday.toDateString()) {
        return 'Kemarin';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(date);
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

const DEFAULT_BUYER_REPLIES = [
    'Halo kak, apakah pesanan saya sudah diproses?',
    'Kira-kira kapan pesanan bisa diambil/dikirim ya?',
    'Terima kasih, kak!',
];

const DEFAULT_SELLER_REPLIES = [
    'Halo, pesanan kamu sedang kami siapkan ya.',
    'Pesanan sudah siap diambil/dikirim.',
    'Terima kasih sudah berbelanja di toko kami!',
];

export function OrderChatPanel({
    conversation,
    initialMessages,
    currentUserId,
    onConversationActivity,
    compact = false,
    className,
    quickReplies,
}: OrderChatPanelProps) {
    const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const [isRealtimeConnected, setIsRealtimeConnected] = useState(
        Boolean(import.meta.env.VITE_REVERB_APP_KEY),
    );
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const activityCallbackRef = useRef(onConversationActivity);

    useEffect(() => {
        activityCallbackRef.current = onConversationActivity;
    }, [onConversationActivity]);

    useEffect(() => {
        const container = scrollContainerRef.current;

        if (container) {
            container.scrollTop = container.scrollHeight;
        }
    }, [messages.length]);

    useEffect(() => {
        setActiveChatConversationId(conversation.id);

        return () => {
            setActiveChatConversationId(null);
        };
    }, [conversation.id]);

    useEffect(() => {
        const echo = getEcho();

        if (!echo) {
            return;
        }

        const channelName = `order-chat.${conversation.id}`;
        const channel = echo.private(channelName);

        channel.subscribed(() => {
            setIsRealtimeConnected(true);
        });

        channel.error(() => {
            setIsRealtimeConnected(false);
        });

        channel.listen(
            '.order-message.sent',
            (payload: OrderMessageSentEvent) => {
                if (payload.conversation_id !== conversation.id) {
                    return;
                }

                const incoming = payload.message;

                setMessages((prev) => {
                    if (prev.some((item) => item.id === incoming.id)) {
                        return prev;
                    }

                    return [...prev, incoming];
                });

                activityCallbackRef.current?.(conversation.id, incoming);

                if (incoming.sender_id !== currentUserId) {
                    fetch(markChatRead.url(conversation.id), {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            Accept: 'application/json',
                            ...getCsrfHeaders(),
                        },
                    })
                        .then(async (response) => {
                            if (!response.ok) {
                                return;
                            }

                            const data = (await response.json()) as {
                                unread_count?: number;
                            };

                            if (typeof data.unread_count === 'number') {
                                setChatUnreadCount(data.unread_count);
                            }
                        })
                        .catch(() => {
                            // Abaikan kegagalan jaringan latar belakang saat menandai terbaca.
                        });
                }
            },
        );

        channel.listen(
            '.order-messages.read',
            (payload: OrderMessagesReadEvent) => {
                if (
                    payload.conversation_id !== conversation.id ||
                    payload.reader_id === currentUserId
                ) {
                    return;
                }

                setMessages((prev) =>
                    prev.map((item) =>
                        item.sender_id === currentUserId && !item.read_at
                            ? { ...item, read_at: payload.read_at }
                            : item,
                    ),
                );
            },
        );

        return () => {
            channel.stopListening('.order-message.sent');
            channel.stopListening('.order-messages.read');
            echo.leave(channelName);
        };
    }, [conversation.id, currentUserId]);

    const groupedMessages = useMemo(() => {
        const groups: Array<{ day: string; items: ChatMessage[] }> = [];

        for (const message of messages) {
            const day = formatDayLabel(message.created_at);
            const lastGroup = groups[groups.length - 1];

            if (lastGroup && lastGroup.day === day) {
                lastGroup.items.push(message);
            } else {
                groups.push({ day, items: [message] });
            }
        }

        return groups;
    }, [messages]);

    const suggestedReplies =
        quickReplies ??
        (currentUserId === conversation.buyer_id
            ? DEFAULT_BUYER_REPLIES
            : DEFAULT_SELLER_REPLIES);

    const submitMessage = async (text?: string) => {
        const content = (text ?? draft).trim();

        if (!content || sending) {
            return;
        }

        setSending(true);
        setSendError(null);

        try {
            const response = await fetch(
                storeChatMessage.url(conversation.id),
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        ...getCsrfHeaders(),
                    },
                    body: JSON.stringify({ body: content }),
                },
            );

            if (!response.ok) {
                const errorData = (await response.json().catch(() => null)) as {
                    message?: string;
                    errors?: Record<string, string[]>;
                } | null;

                const firstError =
                    errorData?.errors?.body?.[0] ??
                    errorData?.message ??
                    'Gagal mengirim pesan. Silakan coba lagi.';

                setSendError(firstError);

                return;
            }

            const data = (await response.json()) as { message: ChatMessage };

            setMessages((prev) => {
                if (prev.some((item) => item.id === data.message.id)) {
                    return prev;
                }

                return [...prev, data.message];
            });

            activityCallbackRef.current?.(conversation.id, data.message);

            if (text === undefined) {
                setDraft('');
            }
        } catch {
            setSendError('Koneksi terganggu. Gagal mengirim pesan.');
        } finally {
            setSending(false);
        }
    };

    return (
        <div
            className={cn(
                'flex flex-col overflow-hidden bg-white',
                compact ? 'h-[28rem]' : 'h-full',
                className,
            )}
        >
            {/* Conversation Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d2d2d7]/60 bg-white/85 px-4 py-3 backdrop-blur-[20px]">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#0071e3]/10 text-xs font-semibold text-[#0071e3]">
                        {getInitials(conversation.counterpart.name)}
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <p className="truncate font-semibold text-[#1d1d1f]">
                                {conversation.counterpart.name}
                            </p>
                            <span className="shrink-0 rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-medium text-[#6e6e73]">
                                {conversation.counterpart.role}
                            </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6e6e73]">
                            <span className="font-medium text-[#0066cc]">
                                {conversation.order_code}
                            </span>
                            {conversation.items_summary && (
                                <span className="truncate">
                                    · {conversation.items_summary}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <span
                        className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-[0.03em] uppercase',
                            isRealtimeConnected
                                ? 'bg-[#34c759]/15 text-[#1b7432]'
                                : 'bg-[#f5f5f7] text-[#6e6e73]',
                        )}
                        title={
                            isRealtimeConnected
                                ? 'Terhubung real-time via Laravel Reverb'
                                : 'Mode fallback (Reverb belum aktif)'
                        }
                    >
                        {isRealtimeConnected ? (
                            <Wifi className="size-3" aria-hidden="true" />
                        ) : (
                            <WifiOff className="size-3" aria-hidden="true" />
                        )}
                        {isRealtimeConnected ? 'Live' : 'Offline'}
                    </span>
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-[980px] border-[#d2d2d7] text-xs"
                    >
                        <Link href={conversation.order_url}>
                            <ExternalLink
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            Lihat Pesanan
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Messages List */}
            <div
                ref={scrollContainerRef}
                className="flex-1 space-y-4 overflow-y-auto bg-white p-4"
            >
                {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                        <div className="grid size-12 place-items-center rounded-[12px] bg-[#f5f5f7] text-[#0071e3]">
                            <MessageCircle
                                className="size-6"
                                aria-hidden="true"
                            />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-[#1d1d1f]">
                            Mulai percakapan dengan{' '}
                            {conversation.counterpart.name}
                        </p>
                        <p className="mt-1 max-w-sm text-xs text-[#6e6e73]">
                            Tanyakan ketersediaan, estimasi pengiriman, atau
                            koordinasi pengambilan untuk pesanan{' '}
                            <span className="font-semibold text-[#1d1d1f]">
                                {conversation.order_code}
                            </span>
                            .
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                            {suggestedReplies.map((reply) => (
                                <button
                                    key={reply}
                                    type="button"
                                    disabled={sending}
                                    onClick={() => void submitMessage(reply)}
                                    className="rounded-[980px] bg-[#f5f5f7] px-3.5 py-1.5 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-[#0071e3]/10 hover:text-[#0071e3] disabled:opacity-50"
                                >
                                    {reply}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    groupedMessages.map((group) => (
                        <div key={group.day} className="space-y-2.5">
                            <div className="flex justify-center">
                                <span className="rounded-full bg-[#f5f5f7] px-3 py-0.5 text-[11px] font-medium text-[#6e6e73]">
                                    {group.day}
                                </span>
                            </div>

                            {group.items.map((message) => {
                                const isMine =
                                    message.sender_id === currentUserId;

                                return (
                                    <div
                                        key={message.id}
                                        className={cn(
                                            'flex flex-col',
                                            isMine
                                                ? 'items-end'
                                                : 'items-start',
                                        )}
                                    >
                                        <div
                                            className={cn(
                                                'max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-sm leading-relaxed',
                                                isMine
                                                    ? 'rounded-br-[4px] bg-[#0071e3] text-white'
                                                    : 'rounded-bl-[4px] bg-[#f5f5f7] text-[#1d1d1f]',
                                            )}
                                        >
                                            <p className="break-words whitespace-pre-wrap">
                                                {message.body}
                                            </p>
                                            <div
                                                className={cn(
                                                    'mt-1 flex items-center justify-end gap-1 text-[11px]',
                                                    isMine
                                                        ? 'text-white/80'
                                                        : 'text-[#6e6e73]',
                                                )}
                                            >
                                                <span>
                                                    {formatMessageTime(
                                                        message.created_at,
                                                    )}
                                                </span>
                                                {isMine &&
                                                    (message.read_at ? (
                                                        <CheckCheck
                                                            className="size-3.5 text-white"
                                                            aria-label="Dibaca"
                                                        />
                                                    ) : (
                                                        <Check
                                                            className="size-3.5"
                                                            aria-label="Terkirim"
                                                        />
                                                    ))}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ))
                )}
            </div>

            {/* Message Composer */}
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    void submitMessage();
                }}
                className="border-t border-[#d2d2d7]/60 bg-white p-3"
            >
                {sendError && (
                    <p
                        role="alert"
                        className="mb-2 rounded-[8px] border-l-4 border-l-[#ff3b30] bg-[#ff3b30]/8 px-3 py-1.5 text-xs font-medium text-[#c92a22]"
                    >
                        {sendError}
                    </p>
                )}

                <div className="flex items-end gap-2">
                    <Textarea
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.shiftKey) {
                                event.preventDefault();
                                void submitMessage();
                            }
                        }}
                        placeholder={`Tulis pesan untuk ${conversation.counterpart.name}...`}
                        aria-label="Tulis pesan chat"
                        rows={1}
                        maxLength={2000}
                        className="max-h-28 min-h-11 flex-1 resize-none border-[#d2d2d7] bg-[#f5f5f7] text-sm focus-visible:bg-white focus-visible:ring-[#0071e3]"
                    />
                    <Button
                        type="submit"
                        disabled={sending || draft.trim().length === 0}
                        className="h-11 shrink-0 rounded-[980px] px-4"
                        aria-label="Kirim pesan"
                    >
                        {sending ? (
                            <Spinner className="size-4" aria-hidden="true" />
                        ) : (
                            <Send className="size-4" aria-hidden="true" />
                        )}
                        <span className="hidden sm:inline">Kirim</span>
                    </Button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#6e6e73]">
                    Tekan Enter untuk mengirim, Shift + Enter untuk baris baru.
                </p>
            </form>
        </div>
    );
}
