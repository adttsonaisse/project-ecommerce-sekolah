import { Link, router } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import {
    ArrowLeft,
    Ban,
    Bell,
    BellOff,
    Check,
    CheckCheck,
    EllipsisVertical,
    Flag,
    MessageCircle,
    Package,
    Receipt,
    Send,
    SendHorizontal,
    ShoppingCart,
    Store,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ReportProblemDrawer } from '@/components/buyer/report-problem-drawer';
import { StatusPill } from '@/components/buyer/status-pill';
import { PhotoStrip } from '@/components/photo-picker';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';
import {
    setActiveChatConversationId,
    setChatUnreadCount,
} from '@/hooks/use-chat-unread';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import { getCsrfHeaders } from '@/lib/csrf';
import { getEcho } from '@/lib/echo';
import { formatRupiah } from '@/lib/format';
import { shortOrderCode } from '@/lib/order-code';
import { stageFromItemStatuses } from '@/lib/order-stage';
import type { OrderStage } from '@/lib/order-stage';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import {
    block as blockChat,
    mute as muteChat,
    read as markChatRead,
    report as reportChat,
    resolve as resolveChat,
} from '@/routes/chats';
import { store as storeChatMessage } from '@/routes/chats/messages';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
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
    backHref?: NonNullable<InertiaLinkProps['href']>;
    reportOpen?: boolean;
    onReportOpenChange?: (open: boolean) => void;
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

export function resolveConversationStage(
    conversation: ChatConversation,
): OrderStage {
    if (conversation.order_status.code === 'completed') {
        return 'collected';
    }

    if (conversation.order_status.code === 'cancelled') {
        return 'cancelled';
    }

    if (conversation.item_status_codes?.length) {
        const stage = stageFromItemStatuses(conversation.item_status_codes);

        return stage === 'collected' || stage === 'cancelled'
            ? 'preparing'
            : stage;
    }

    return 'preparing';
}

export function conversationCounterLabel(
    conversation: ChatConversation,
): string {
    if (conversation.order_pickup_location) {
        return conversation.order_pickup_location;
    }

    return `Counter ${conversation.counterpart.name}`;
}

const DEFAULT_BUYER_REPLIES = [
    'Sudah siap belum, kak?',
    'Bisa ambil pulang sekolah?',
    'Terima kasih!',
];

const DEFAULT_SELLER_REPLIES = [
    '⏳ Sedang disiapkan ya',
    '✅ Siap diambil',
    'Terima kasih! 🙌',
];

export function OrderChatPanel({
    conversation,
    initialMessages,
    currentUserId,
    onConversationActivity,
    compact = false,
    className,
    quickReplies,
    backHref,
    reportOpen = false,
    onReportOpenChange,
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

    const isBuyerView = currentUserId === conversation.buyer_id;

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
        (isBuyerView ? DEFAULT_BUYER_REPLIES : DEFAULT_SELLER_REPLIES);

    const [flags, setFlags] = useState({
        muted: conversation.muted ?? false,
        resolved: conversation.resolved ?? false,
        blocked: conversation.blocked ?? false,
    });
    const [reportUserOpen, setReportUserOpen] = useState(false);
    const [blockOpen, setBlockOpen] = useState(false);

    const moderate = (
        url: string,
        change: Partial<typeof flags>,
        message: string,
    ) =>
        router.post(url, change, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                setFlags((last) => ({ ...last, ...change }));
                toast.success(message);
            },
            onError: () => toast.error('Gagal. Coba lagi.'),
        });

    const submitMessage = async (
        text?: string,
        photo?: File,
    ): Promise<boolean> => {
        const content = (text ?? draft).trim();

        if (!content || sending) {
            return false;
        }

        setSending(true);
        setSendError(null);

        const form = new FormData();

        form.append('body', content);

        if (photo) {
            form.append('photo', photo);
        }

        try {
            const response = await fetch(
                storeChatMessage.url(conversation.id),
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        ...getCsrfHeaders(),
                    },
                    body: form,
                },
            );

            if (!response.ok) {
                const errorData = (await response.json().catch(() => null)) as {
                    message?: string;
                    errors?: Record<string, string[]>;
                } | null;

                const firstError =
                    errorData?.errors?.body?.[0] ??
                    errorData?.errors?.photo?.[0] ??
                    errorData?.message ??
                    'Gagal mengirim pesan. Silakan coba lagi.';

                setSendError(firstError);

                return false;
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

            return true;
        } catch {
            setSendError('Koneksi terganggu. Gagal mengirim pesan.');

            return false;
        } finally {
            setSending(false);
        }
    };

    const tone = avatarTone(conversation.counterpart.id);
    const stage = resolveConversationStage(conversation);
    const sellerSubtitle = [
        conversation.counterpart.class,
        `Pesanan ${conversation.order_code}`,
        conversation.order_status.label,
    ]
        .filter(Boolean)
        .join(' · ');

    if (isBuyerView) {
        return (
            <div
                className={cn(
                    'flex min-w-0 flex-col overflow-hidden bg-white',
                    compact ? 'h-[28rem]' : 'h-full',
                    className,
                )}
            >
                {/* Buyer Conversation Header (matches Buyer Chat & Mobile Buyer Chat in SmeCart.pen) */}
                <div className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 lg:px-6 lg:py-[18px]">
                    {backHref && !compact && (
                        <Link
                            href={backHref}
                            aria-label="Kembali ke daftar chat"
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:hidden"
                        >
                            <ArrowLeft
                                className="size-[18px]"
                                aria-hidden="true"
                            />
                        </Link>
                    )}

                    <span
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-ink lg:size-[42px]"
                        aria-hidden="true"
                    >
                        <Store className="size-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-extrabold text-ink">
                            {conversation.counterpart.name}
                        </p>
                        <p className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-subtle lg:text-xs">
                            <span
                                className={cn(
                                    'size-1.5 shrink-0 rounded-full lg:size-[7px]',
                                    isRealtimeConnected
                                        ? 'bg-brand'
                                        : 'bg-line',
                                )}
                                title={
                                    isRealtimeConnected
                                        ? 'Terhubung real-time'
                                        : 'Mode fallback, pesan baru muncul saat dimuat ulang'
                                }
                            />
                            <span className="sr-only">
                                {isRealtimeConnected
                                    ? 'Terhubung real-time. '
                                    : 'Tidak terhubung real-time. '}
                            </span>
                            <span className="truncate lg:hidden">
                                {isRealtimeConnected
                                    ? 'Outlet online'
                                    : `Pesanan ${conversation.order_code}`}
                            </span>
                            <span className="hidden truncate lg:inline">
                                {isRealtimeConnected
                                    ? 'Online · biasanya balas dalam 2 menit'
                                    : `Pesanan ${conversation.order_code}`}
                            </span>
                        </p>
                    </div>

                    {onReportOpenChange && (
                        <button
                            type="button"
                            onClick={() => onReportOpenChange(true)}
                            aria-label="Laporkan masalah"
                            title="Laporkan masalah"
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none xl:hidden"
                        >
                            <Flag className="size-4" aria-hidden="true" />
                        </button>
                    )}

                    {compact && (
                        <Link
                            href={conversation.order_url}
                            aria-label="Lihat pesanan"
                            title="Lihat pesanan"
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <Receipt className="size-4" aria-hidden="true" />
                        </Link>
                    )}
                </div>

                {onReportOpenChange && (
                    <ReportProblemDrawer
                        conversation={conversation}
                        open={reportOpen}
                        onOpenChange={onReportOpenChange}
                        onSend={submitMessage}
                    />
                )}

                {/* Mobile Pinned Order Banner (matches Mobile Buyer Chat in SmeCart.pen) */}
                {!compact && (
                    <div className="bg-canvas px-4 py-2.5 lg:hidden">
                        <MobileOrderBanner
                            conversation={conversation}
                            stage={stage}
                        />
                    </div>
                )}

                {/* Buyer Messages Area */}
                <div
                    ref={scrollContainerRef}
                    className={cn(
                        'flex flex-1 flex-col overflow-y-auto px-4 py-4 lg:px-6 lg:py-6',
                        compact ? 'bg-white' : 'bg-canvas lg:bg-white',
                    )}
                >
                    <div className="mt-auto flex flex-col gap-2.5 lg:gap-3">
                        <div
                            className={cn(
                                'justify-end',
                                compact ? 'flex' : 'hidden lg:flex',
                            )}
                        >
                            <BuyerOrderRefCard conversation={conversation} />
                        </div>

                        {messages.length === 0 ? (
                            <div className="flex flex-col items-center py-6 text-center">
                                <div className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                                    <MessageCircle
                                        className="size-6"
                                        aria-hidden="true"
                                    />
                                </div>
                                <p className="mt-3 text-sm font-semibold text-ink">
                                    Mulai percakapan dengan{' '}
                                    {conversation.counterpart.name}
                                </p>
                                <p className="mt-1 max-w-sm text-xs text-subtle">
                                    Tanyakan ketersediaan, estimasi siap, atau
                                    koordinasi pengambilan untuk pesanan ini.
                                </p>
                            </div>
                        ) : (
                            groupedMessages.map((group) => (
                                <div
                                    key={group.day}
                                    className="flex flex-col gap-2.5 lg:gap-3"
                                >
                                    <div className="flex justify-center">
                                        <span
                                            className={cn(
                                                'rounded-full px-3 py-1 text-[11px] font-bold text-subtle',
                                                compact
                                                    ? 'bg-canvas'
                                                    : 'bg-white lg:bg-canvas',
                                            )}
                                        >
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
                                                    'flex',
                                                    isMine
                                                        ? 'justify-end'
                                                        : 'justify-start',
                                                )}
                                            >
                                                <div
                                                    className={cn(
                                                        'flex max-w-[min(22.5rem,82%)] flex-col gap-1 px-3.5 py-2.5 lg:px-4 lg:py-3',
                                                        isMine
                                                            ? 'rounded-[20px_20px_6px_20px] bg-brand text-white lg:rounded-[22px_22px_6px_22px]'
                                                            : cn(
                                                                  'rounded-[20px_20px_20px_6px] text-ink lg:rounded-[22px_22px_22px_6px]',
                                                                  compact
                                                                      ? 'bg-canvas'
                                                                      : 'bg-white lg:bg-canvas',
                                                              ),
                                                    )}
                                                >
                                                    <p className="text-[13px] leading-relaxed font-medium break-words whitespace-pre-wrap">
                                                        {message.body}
                                                    </p>
                                                    <PhotoStrip
                                                        photos={
                                                            message.photo
                                                                ? [
                                                                      message.photo,
                                                                  ]
                                                                : undefined
                                                        }
                                                    />
                                                    <div
                                                        className={cn(
                                                            'flex items-center gap-1 text-[10px] font-semibold',
                                                            isMine
                                                                ? 'justify-end text-[#C7D2FE]'
                                                                : 'text-subtle',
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
                </div>

                {/* Buyer Quick Replies & Composer */}
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submitMessage();
                    }}
                    className="flex flex-col gap-2.5 bg-white pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] lg:gap-3.5 lg:pt-0 lg:pb-5"
                >
                    {sendError && (
                        <p
                            role="alert"
                            className="mx-4 rounded-full bg-[#FEE2E2] px-4 py-2 text-xs font-semibold text-[#B91C1C] lg:mx-6"
                        >
                            {sendError}
                        </p>
                    )}

                    <div className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 lg:flex-wrap lg:px-6">
                        {suggestedReplies.map((reply) => (
                            <button
                                key={reply}
                                type="button"
                                disabled={sending}
                                onClick={() => void submitMessage(reply)}
                                className="shrink-0 rounded-full border border-line bg-white px-3 py-[7px] text-xs font-semibold text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
                            >
                                {reply}
                            </button>
                        ))}
                    </div>

                    <div className="px-4 lg:px-6">
                        <div className="flex items-end gap-2.5 rounded-full bg-canvas py-1.5 pr-1.5 pl-4 focus-within:ring-2 focus-within:ring-brand lg:pl-[18px]">
                            <textarea
                                value={draft}
                                onChange={(event) =>
                                    setDraft(event.target.value)
                                }
                                onKeyDown={(event) => {
                                    if (
                                        event.key === 'Enter' &&
                                        !event.shiftKey
                                    ) {
                                        event.preventDefault();
                                        void submitMessage();
                                    }
                                }}
                                placeholder="Tulis pesan…"
                                aria-label="Tulis pesan chat"
                                aria-describedby={`chat-composer-hint-${conversation.id}`}
                                rows={1}
                                maxLength={2000}
                                className="max-h-24 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-[13px] font-medium text-ink outline-none placeholder:text-subtle"
                            />
                            <button
                                type="submit"
                                disabled={sending || draft.trim().length === 0}
                                className="grid size-[38px] shrink-0 place-items-center rounded-full bg-brand text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
                                aria-label="Kirim pesan"
                            >
                                {sending ? (
                                    <Spinner
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <SendHorizontal
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                            </button>
                        </div>
                    </div>
                    <p
                        id={`chat-composer-hint-${conversation.id}`}
                        className="sr-only"
                    >
                        Tekan Enter untuk mengirim, Shift + Enter untuk baris
                        baru.
                    </p>
                </form>
            </div>
        );
    }

    return (
        <div
            className={cn(
                'flex flex-col overflow-hidden bg-white',
                compact ? 'h-[28rem]' : 'h-full',
                className,
            )}
        >
            {/* Seller Conversation Header */}
            <div className="flex items-center gap-3 px-5 py-4">
                {backHref && !compact && (
                    <Link
                        href={backHref}
                        aria-label="Kembali ke daftar chat"
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:hidden"
                    >
                        <ArrowLeft className="size-[18px]" aria-hidden="true" />
                    </Link>
                )}
                <div
                    className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full text-[15px] font-extrabold"
                    style={{
                        backgroundColor: tone.background,
                        color: tone.color,
                    }}
                    aria-hidden="true"
                >
                    {conversation.counterpart.avatar ? (
                        <img
                            src={conversation.counterpart.avatar}
                            alt=""
                            className="size-full object-cover"
                        />
                    ) : (
                        initialsOf(conversation.counterpart.name)
                    )}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold text-ink">
                        {conversation.counterpart.name}
                    </p>
                    <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-subtle">
                        <span
                            className={cn(
                                'size-[7px] shrink-0 rounded-full',
                                isRealtimeConnected ? 'bg-brand' : 'bg-line',
                            )}
                            title={
                                isRealtimeConnected
                                    ? 'Terhubung real-time'
                                    : 'Mode fallback, pesan baru muncul saat dimuat ulang'
                            }
                        />
                        <span className="sr-only">
                            {isRealtimeConnected
                                ? 'Terhubung real-time. '
                                : 'Tidak terhubung real-time. '}
                        </span>
                        <span className="truncate">{sellerSubtitle}</span>
                    </p>
                </div>
                {/* SmeCart "Seller Chat · More Menu" */}
                <DropdownMenu>
                    <DropdownMenuTrigger
                        aria-label="Menu percakapan"
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <EllipsisVertical
                            className="size-4"
                            aria-hidden="true"
                        />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[250px]">
                        <DropdownMenuItem asChild>
                            <Link
                                href={conversation.order_url}
                                className="cursor-pointer"
                            >
                                <Receipt aria-hidden="true" />
                                Lihat pesanan ini
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link
                                href={sellerOrdersIndex({
                                    query: { q: conversation.counterpart.name },
                                })}
                                className="cursor-pointer"
                            >
                                <ShoppingCart aria-hidden="true" />
                                Semua pesanan pembeli ini
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() =>
                                moderate(
                                    muteChat(conversation.id).url,
                                    { muted: !flags.muted },
                                    flags.muted
                                        ? 'Notifikasi chat dinyalakan lagi.'
                                        : 'Chat dibisukan.',
                                )
                            }
                        >
                            {flags.muted ? (
                                <Bell aria-hidden="true" />
                            ) : (
                                <BellOff aria-hidden="true" />
                            )}
                            {flags.muted
                                ? 'Nyalakan notifikasi'
                                : 'Bisukan chat'}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() =>
                                moderate(
                                    resolveChat(conversation.id).url,
                                    { resolved: !flags.resolved },
                                    flags.resolved
                                        ? 'Chat dibuka lagi.'
                                        : 'Chat ditandai selesai.',
                                )
                            }
                        >
                            <CheckCheck aria-hidden="true" />
                            {flags.resolved
                                ? 'Buka chat lagi'
                                : 'Tandai selesai'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            onSelect={() => setReportUserOpen(true)}
                            className="text-[#B45309] focus:text-[#B45309]"
                        >
                            <Flag aria-hidden="true" className="text-current" />
                            Laporkan pembeli
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() =>
                                flags.blocked
                                    ? moderate(
                                          blockChat(conversation.id).url,
                                          { blocked: false },
                                          'Blokir dibuka.',
                                      )
                                    : setBlockOpen(true)
                            }
                            className="text-danger focus:text-danger"
                        >
                            <Ban aria-hidden="true" className="text-current" />
                            {flags.blocked ? 'Buka blokir' : 'Blokir pembeli'}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            <ReasonFormDialog
                open={reportUserOpen}
                onOpenChange={setReportUserOpen}
                form={reportChat.form(conversation.id)}
                field="reason"
                icon={Flag}
                tone="warning"
                title={`Laporkan ${conversation.counterpart.name}?`}
                description={`Pesanan ${shortOrderCode(conversation.order_code)}`}
                reasons={[
                    'Kata-kata kasar atau ancaman',
                    'Penipuan atau pesanan palsu',
                    'Spam',
                ]}
                messageLabel="Ceritakan ke admin"
                messagePlaceholder="Apa yang terjadi?"
                notice="Admin SmeCart akan memeriksa laporan ini. Pembeli tidak diberi tahu."
                submitIcon={Send}
                submitLabel="Kirim laporan"
            />
            <AlertDialog open={blockOpen} onOpenChange={setBlockOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Blokir {conversation.counterpart.name}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Kalian tidak bisa saling mengirim pesan. Pesanan
                            yang sedang berjalan tetap harus diselesaikan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel asChild>
                            <Button type="button" variant="outline">
                                Batal
                            </Button>
                        </AlertDialogCancel>
                        <AlertDialogAction asChild>
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={() =>
                                    moderate(
                                        blockChat(conversation.id).url,
                                        { blocked: true },
                                        'Pembeli diblokir.',
                                    )
                                }
                            >
                                <Ban aria-hidden="true" />
                                Blokir
                            </Button>
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {(flags.blocked || flags.resolved || flags.muted) && (
                <p className="mx-5 mb-3 rounded-full bg-canvas px-4 py-2 text-center text-xs font-semibold text-subtle">
                    {flags.blocked
                        ? 'Pembeli ini kamu blokir. Buka blokir untuk mengirim pesan.'
                        : flags.resolved
                          ? 'Chat ini sudah ditandai selesai.'
                          : 'Notifikasi chat ini dibisukan.'}
                </p>
            )}

            {/* Seller Messages List */}
            <div
                ref={scrollContainerRef}
                className="flex flex-1 flex-col overflow-y-auto bg-[#FAFBFC] px-4 py-5 sm:px-6"
            >
                <div className="mt-auto flex flex-col gap-3">
                    <OrderCardPill conversation={conversation} />

                    {messages.length === 0 ? (
                        <div className="flex flex-col items-center py-6 text-center">
                            <div className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                                <MessageCircle
                                    className="size-6"
                                    aria-hidden="true"
                                />
                            </div>
                            <p className="mt-3 text-sm font-semibold text-ink">
                                Mulai percakapan dengan{' '}
                                {conversation.counterpart.name}
                            </p>
                            <p className="mt-1 max-w-sm text-xs text-subtle">
                                Tanyakan ketersediaan, estimasi pengiriman, atau
                                koordinasi pengambilan untuk pesanan ini.
                            </p>
                        </div>
                    ) : (
                        groupedMessages.map((group) => (
                            <div
                                key={group.day}
                                className="flex flex-col gap-3"
                            >
                                <div className="flex justify-center">
                                    <span className="rounded-full bg-canvas px-3 py-1 text-[11px] font-bold text-subtle">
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
                                                'flex',
                                                isMine
                                                    ? 'justify-end'
                                                    : 'justify-start',
                                            )}
                                        >
                                            <div
                                                className={cn(
                                                    'flex max-w-[min(26rem,85%)] flex-col gap-1 px-4 py-3',
                                                    isMine
                                                        ? 'rounded-[24px_24px_6px_24px] bg-ink text-white'
                                                        : 'rounded-[24px_24px_24px_6px] bg-white text-ink',
                                                )}
                                            >
                                                <p className="text-sm font-medium break-words whitespace-pre-wrap">
                                                    {message.body}
                                                </p>
                                                <PhotoStrip
                                                    photos={
                                                        message.photo
                                                            ? [message.photo]
                                                            : undefined
                                                    }
                                                />
                                                <div
                                                    className={cn(
                                                        'flex items-center gap-1 text-[10px] font-semibold',
                                                        isMine
                                                            ? 'justify-end text-[#94A3B8]'
                                                            : 'text-subtle',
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
                                                                className="size-3.5 text-[#A5B4FC]"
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
            </div>

            {/* Seller Message Composer */}
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    void submitMessage();
                }}
                className="flex flex-col gap-3 bg-white px-4 pt-3.5 pb-4 sm:px-5 sm:pb-5"
            >
                {sendError && (
                    <p
                        role="alert"
                        className="rounded-full bg-[#FEE2E2] px-4 py-2 text-xs font-semibold text-[#B91C1C]"
                    >
                        {sendError}
                    </p>
                )}

                <div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                    {suggestedReplies.map((reply) => (
                        <button
                            key={reply}
                            type="button"
                            disabled={sending}
                            onClick={() => void submitMessage(reply)}
                            className="shrink-0 rounded-full bg-canvas px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
                        >
                            {reply}
                        </button>
                    ))}
                </div>

                <div className="flex items-end gap-2.5 rounded-[28px] bg-canvas py-1.5 pr-1.5 pl-[18px] focus-within:ring-2 focus-within:ring-brand">
                    <textarea
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.shiftKey) {
                                event.preventDefault();
                                void submitMessage();
                            }
                        }}
                        placeholder="Tulis balasan…"
                        aria-label="Tulis pesan chat"
                        aria-describedby={`chat-composer-hint-${conversation.id}`}
                        rows={1}
                        maxLength={2000}
                        className="max-h-28 min-h-11 flex-1 resize-none bg-transparent py-3 text-sm font-medium text-ink outline-none placeholder:text-[#94A3B8]"
                    />
                    <button
                        type="submit"
                        disabled={sending || draft.trim().length === 0}
                        className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
                        aria-label="Kirim pesan"
                    >
                        {sending ? (
                            <Spinner className="size-4" aria-hidden="true" />
                        ) : (
                            <SendHorizontal
                                className="size-[18px]"
                                aria-hidden="true"
                            />
                        )}
                    </button>
                </div>
                <p
                    id={`chat-composer-hint-${conversation.id}`}
                    className="sr-only"
                >
                    Tekan Enter untuk mengirim, Shift + Enter untuk baris baru.
                </p>
            </form>
        </div>
    );
}

function BuyerOrderThumb({
    image,
    alt,
    size,
}: {
    image: string | null | undefined;
    alt: string;
    size: 'sm' | 'md';
}) {
    const src = productImageUrl(image ?? null);

    return (
        <span
            className={cn(
                'flex aspect-[3/4] shrink-0 items-center justify-center overflow-hidden bg-canvas',
                size === 'md' ? 'w-10 rounded-[12px]' : 'w-9 rounded-[10px]',
            )}
        >
            {src ? (
                <img
                    src={src}
                    alt={alt}
                    className="size-full object-cover"
                    loading="lazy"
                />
            ) : (
                <Package className="size-4 text-subtle" aria-hidden="true" />
            )}
        </span>
    );
}

function BuyerOrderRefCard({
    conversation,
}: {
    conversation: ChatConversation;
}) {
    const counter = conversationCounterLabel(conversation);
    const itemsCount = conversation.items_count ?? 1;

    return (
        <Link
            href={conversation.order_url}
            className="flex w-full max-w-[360px] items-center gap-3 rounded-[22px] border border-line bg-white p-3 transition-colors hover:bg-canvas/50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
            <BuyerOrderThumb
                image={conversation.first_item_image}
                alt={conversation.order_code}
                size="md"
            />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold text-ink">
                    {conversation.order_code}
                    {typeof conversation.order_total === 'number' &&
                        ` · ${formatRupiah(conversation.order_total)}`}
                </span>
                <span className="block truncate text-[11px] font-medium text-subtle">
                    {itemsCount} item · ambil di {counter}
                </span>
            </span>
        </Link>
    );
}

function MobileOrderBanner({
    conversation,
    stage,
}: {
    conversation: ChatConversation;
    stage: OrderStage;
}) {
    const counter = conversationCounterLabel(conversation);
    const paymentText = conversation.order_payment
        ? conversation.order_payment.paid
            ? `${conversation.order_payment.method} · lunas`
            : `bayar ${conversation.order_payment.method.toLowerCase()} ${formatRupiah(conversation.order_total ?? 0)}`
        : formatRupiah(conversation.order_total ?? 0);

    return (
        <Link
            href={conversation.order_url}
            className="flex min-w-0 items-center gap-2.5 rounded-[18px] bg-white px-3 py-2.5 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
            <BuyerOrderThumb
                image={conversation.first_item_image}
                alt={conversation.order_code}
                size="sm"
            />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-ink">
                    {conversation.order_code}
                </span>
                <span className="block truncate text-[11px] font-medium text-subtle">
                    {counter} · {paymentText}
                </span>
            </span>
            <StatusPill stage={stage} />
        </Link>
    );
}

const ORDER_STATUS_TAG: Record<string, string> = {
    open: 'bg-[#FEF3C7] text-[#B45309]',
    partially_paid: 'bg-[#FEF3C7] text-[#B45309]',
    paid: 'bg-[#DBEAFE] text-[#1D4ED8]',
    partially_completed: 'bg-brand-soft text-[#4338CA]',
    completed: 'bg-[#DCFCE7] text-[#15803D]',
    cancelled: 'bg-[#FEE2E2] text-[#B91C1C]',
};

function OrderCardPill({ conversation }: { conversation: ChatConversation }) {
    const details = [
        conversation.items_summary,
        conversation.order_payment
            ? conversation.order_payment.paid
                ? `lunas ${conversation.order_payment.method}`
                : `${conversation.order_payment.status.toLowerCase()} · ${conversation.order_payment.method}`
            : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <Link
            href={conversation.order_url}
            className="flex w-full max-w-[25rem] items-center gap-3 rounded-full bg-white py-2 pr-4 pl-2 transition-shadow hover:ring-2 hover:ring-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-canvas text-ink">
                <Receipt className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold text-ink">
                    {conversation.order_code}
                    {typeof conversation.order_total === 'number' &&
                        ` · Rp ${conversation.order_total.toLocaleString('id-ID')}`}
                </span>
                {details && (
                    <span className="block truncate text-[11px] font-medium text-subtle">
                        {details}
                    </span>
                )}
            </span>
            <span
                className={cn(
                    'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold',
                    ORDER_STATUS_TAG[conversation.order_status.code] ??
                        'bg-[#FEF3C7] text-[#B45309]',
                )}
            >
                {conversation.order_status.label}
            </span>
        </Link>
    );
}
