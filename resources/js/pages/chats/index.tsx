import { Head, Link, usePage } from '@inertiajs/react';
import { MessageCircle, Package, Search, SquarePen, Store } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    conversationCounterLabel,
    OrderChatPanel,
    resolveConversationStage,
} from '@/components/chat/order-chat-panel';
import { Button } from '@/components/ui/button';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import { formatRupiah } from '@/lib/format';
import { ORDER_STAGE_LABEL } from '@/lib/order-stage';
import { cn } from '@/lib/utils';
import { index as chatsIndex, show as chatShow } from '@/routes/chats';
import { index as ordersIndex } from '@/routes/orders';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import type {
    ChatConversation,
    ChatCounterpartProfile,
    ChatMessage,
    OrderMessageSentEvent,
} from '@/types/chat';

type ChatsPageProps = {
    conversations: ChatConversation[];
    activeConversation: ChatConversation | null;
    messages: ChatMessage[];
    profile?: ChatCounterpartProfile | null;
};

const BUYER_THREAD_TINTS = [
    'bg-[#FEF3C7]',
    'bg-[#FBCFE8]',
    'bg-[#F1F5F9]',
    'bg-[#E0E7FF]',
];

function formatRelativeTime(value: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
        return new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        }).format(date);
    }

    if (date.toDateString() === yesterday.toDateString()) {
        return 'Kemarin';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
    }).format(date);
}

export default function ChatsIndex(props: ChatsPageProps) {
    const syncKey = `${props.activeConversation?.id ?? 'none'}:${props.conversations
        .map((c) => `${c.id}-${c.unread_count}-${c.last_message?.id ?? 0}`)
        .join('|')}`;

    return <ChatsWorkspace key={syncKey} {...props} />;
}

function ChatsWorkspace({
    conversations: initialConversations,
    activeConversation,
    messages,
    profile = null,
}: ChatsPageProps) {
    const { auth, shoppingMode } = usePage().props;
    const currentUserId = auth.user?.id ?? 0;
    const role = auth.user?.role;
    const isBuyerLayout = role !== 'seller' || shoppingMode === 'buyer';

    const [conversations, setConversations] =
        useState<ChatConversation[]>(initialConversations);
    const [searchQuery, setSearchQuery] = useState('');
    const [reportOpen, setReportOpen] = useState(false);
    const [inboxTab, setInboxTab] = useState<'all' | 'unread' | 'active'>(
        'all',
    );

    const bumpConversation = useCallback(
        (
            conversationId: number,
            message: ChatMessage,
            incrementUnread: boolean,
        ) => {
            setConversations((prev) => {
                const index = prev.findIndex((c) => c.id === conversationId);

                if (index === -1) {
                    return prev;
                }

                const existing = prev[index];
                const updated: ChatConversation = {
                    ...existing,
                    last_message: message,
                    last_message_at:
                        message.created_at ?? existing.last_message_at,
                    unread_count: incrementUnread
                        ? existing.unread_count + 1
                        : 0,
                };

                const rest = prev.filter((c) => c.id !== conversationId);

                return [updated, ...rest];
            });
        },
        [],
    );

    useEffect(() => {
        const handleGlobalMessage = (event: Event) => {
            const payload = (event as CustomEvent<OrderMessageSentEvent>)
                .detail;

            if (!payload) {
                return;
            }

            const isViewingThis =
                activeConversation?.id === payload.conversation_id;

            if (isViewingThis) {
                return;
            }

            bumpConversation(
                payload.conversation_id,
                payload.message,
                payload.message.sender_id !== currentUserId,
            );
        };

        window.addEventListener('educart:chat-message', handleGlobalMessage);

        return () => {
            window.removeEventListener(
                'educart:chat-message',
                handleGlobalMessage,
            );
        };
    }, [activeConversation?.id, bumpConversation, currentUserId]);

    const handlePanelActivity = useCallback(
        (conversationId: number, message: ChatMessage) => {
            bumpConversation(conversationId, message, false);
        },
        [bumpConversation],
    );

    const filteredConversations = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        if (!q) {
            return conversations;
        }

        return conversations.filter(
            (c) =>
                c.counterpart.name.toLowerCase().includes(q) ||
                c.order_code.toLowerCase().includes(q) ||
                c.items_summary.toLowerCase().includes(q),
        );
    }, [conversations, searchQuery]);

    const fallbackOrdersHref =
        role === 'seller' && shoppingMode !== 'buyer'
            ? sellerOrdersIndex()
            : ordersIndex();
    const unreadThreads = conversations.filter(
        (conversation) => conversation.unread_count > 0,
    ).length;
    const visibleConversations = filteredConversations.filter(
        (conversation) => {
            if (isBuyerLayout) {
                return true;
            }

            if (inboxTab === 'unread') {
                return conversation.unread_count > 0;
            }

            if (inboxTab === 'active') {
                return !['completed', 'cancelled'].includes(
                    conversation.order_status.code,
                );
            }

            return true;
        },
    );

    const isBuyerActiveThread =
        activeConversation !== null &&
        activeConversation.buyer_id === currentUserId;

    return (
        <>
            <Head
                title={
                    activeConversation
                        ? `Chat ${activeConversation.counterpart.name}`
                        : 'Chat Pesanan'
                }
            />

            <div
                className={cn(
                    'w-full',
                    isBuyerLayout
                        ? activeConversation
                            ? 'mx-auto max-w-[1440px] lg:px-20 lg:py-4'
                            : 'mx-auto max-w-[1440px] px-4 pt-2 pb-4 sm:px-5 lg:px-20 lg:py-4'
                        : 'px-4 pt-1 pb-4 sm:px-5 md:py-5',
                )}
            >
                <div
                    className={cn(
                        'grid gap-5',
                        isBuyerLayout
                            ? cn(
                                  activeConversation
                                      ? 'h-[calc(100dvh-4.75rem)] lg:h-[calc(100dvh-7.75rem)]'
                                      : 'h-[calc(100dvh-11rem)] min-h-[28rem] lg:h-[calc(100dvh-7.75rem)]',
                                  'lg:grid-cols-[320px_minmax(0,1fr)]',
                                  activeConversation &&
                                      'xl:grid-cols-[320px_minmax(0,1fr)_280px]',
                              )
                            : cn(
                                  'h-[calc(100dvh-12rem)] min-h-[30rem] sm:h-[calc(100dvh-13rem)] md:h-[calc(100dvh-2.5rem)] lg:grid-cols-[330px_minmax(0,1fr)]',
                                  activeConversation &&
                                      'xl:grid-cols-[330px_minmax(0,1fr)_280px]',
                              ),
                    )}
                >
                    {/* Inbox */}
                    <aside
                        aria-label="Daftar percakapan"
                        className={cn(
                            'min-h-0 flex-col overflow-hidden rounded-[32px] bg-white',
                            isBuyerLayout ? 'gap-3 p-5' : 'gap-2 p-4',
                            activeConversation ? 'hidden lg:flex' : 'flex',
                        )}
                    >
                        {isBuyerLayout ? (
                            <div className="flex items-center justify-between gap-2">
                                <h1 className="min-w-0 flex-1 text-[22px] font-extrabold text-ink">
                                    Pesan
                                </h1>
                                <Link
                                    href={fallbackOrdersHref}
                                    aria-label="Mulai chat dari pesanan"
                                    title="Mulai chat dari pesanan"
                                    className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <SquarePen
                                        className="size-[18px]"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 px-1.5 pt-1 pb-1.5">
                                <h1 className="min-w-0 flex-1 text-[22px] font-extrabold text-ink">
                                    Chat pembeli
                                </h1>
                                <Link
                                    href={fallbackOrdersHref}
                                    aria-label="Mulai chat dari pesanan"
                                    title="Mulai chat dari pesanan"
                                    className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <SquarePen
                                        className="size-[18px]"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </div>
                        )}

                        <label
                            className={cn(
                                'flex items-center gap-2 rounded-full bg-canvas px-4 focus-within:ring-2 focus-within:ring-brand',
                                isBuyerLayout ? 'py-2.5' : 'py-[11px]',
                            )}
                        >
                            <Search
                                className="size-3.5 shrink-0 text-subtle"
                                aria-hidden="true"
                            />
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                type="search"
                                placeholder={
                                    isBuyerLayout
                                        ? 'Cari toko…'
                                        : 'Cari pembeli atau no. pesanan'
                                }
                                aria-label="Cari percakapan"
                                className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-subtle"
                            />
                        </label>

                        {!isBuyerLayout && (
                            <div
                                className="flex gap-1.5 py-1"
                                role="group"
                                aria-label="Saring percakapan"
                            >
                                {(
                                    [
                                        ['all', 'Semua'],
                                        [
                                            'unread',
                                            unreadThreads > 0
                                                ? `Belum dibaca ${unreadThreads}`
                                                : 'Belum dibaca',
                                        ],
                                        ['active', 'Pesanan aktif'],
                                    ] as const
                                ).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={inboxTab === value}
                                        onClick={() => setInboxTab(value)}
                                        className={cn(
                                            'rounded-full px-3 py-[7px] text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                            inboxTab === value
                                                ? 'bg-ink text-white'
                                                : 'bg-canvas text-subtle hover:text-ink',
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-1">
                            {visibleConversations.length === 0 ? (
                                <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
                                    <div className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                                        <MessageCircle
                                            className="size-6"
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <p className="mt-3 text-sm font-semibold text-ink">
                                        {searchQuery.trim() ||
                                        (!isBuyerLayout && inboxTab !== 'all')
                                            ? 'Percakapan tidak ditemukan'
                                            : 'Belum ada percakapan'}
                                    </p>
                                    <p className="mt-1 text-xs text-subtle">
                                        {searchQuery.trim() ||
                                        (!isBuyerLayout && inboxTab !== 'all')
                                            ? 'Coba kata kunci atau filter lain.'
                                            : 'Buka detail pesanan lalu klik tombol Chat untuk menghubungi penjual.'}
                                    </p>
                                    {!searchQuery.trim() &&
                                        (isBuyerLayout ||
                                            inboxTab === 'all') && (
                                            <Button
                                                asChild
                                                variant="pill"
                                                size="sm"
                                                className="mt-4"
                                            >
                                                <Link href={fallbackOrdersHref}>
                                                    <Package
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    Lihat Pesanan
                                                </Link>
                                            </Button>
                                        )}
                                </div>
                            ) : isBuyerLayout ? (
                                visibleConversations.map((conv, index) => (
                                    <BuyerThreadRow
                                        key={conv.id}
                                        conversation={conv}
                                        active={
                                            activeConversation?.id === conv.id
                                        }
                                        currentUserId={currentUserId}
                                        index={index}
                                    />
                                ))
                            ) : (
                                visibleConversations.map((conv) => (
                                    <SellerThreadRow
                                        key={conv.id}
                                        conversation={conv}
                                        active={
                                            activeConversation?.id === conv.id
                                        }
                                        currentUserId={currentUserId}
                                    />
                                ))
                            )}
                        </div>
                    </aside>

                    {/* Active Chat Panel */}
                    <main
                        className={cn(
                            'min-h-0 flex-col overflow-hidden bg-white',
                            isBuyerLayout && activeConversation
                                ? 'flex rounded-none lg:rounded-[32px]'
                                : cn(
                                      'rounded-[32px]',
                                      activeConversation
                                          ? 'flex'
                                          : 'hidden lg:flex',
                                  ),
                        )}
                    >
                        {activeConversation ? (
                            <div className="min-h-0 flex-1">
                                <OrderChatPanel
                                    key={activeConversation.id}
                                    conversation={activeConversation}
                                    initialMessages={messages}
                                    currentUserId={currentUserId}
                                    onConversationActivity={handlePanelActivity}
                                    backHref={chatsIndex()}
                                    reportOpen={reportOpen}
                                    onReportOpenChange={
                                        isBuyerActiveThread
                                            ? setReportOpen
                                            : undefined
                                    }
                                />
                            </div>
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center bg-white px-6 text-center">
                                <div className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
                                    <MessageCircle
                                        className="size-7"
                                        aria-hidden="true"
                                    />
                                </div>
                                <h2 className="mt-4 text-lg font-extrabold text-ink">
                                    Pilih percakapan
                                </h2>
                                <p className="mt-1 max-w-sm text-sm text-subtle">
                                    Pilih salah satu chat pesanan di sebelah
                                    kiri untuk melihat riwayat pesan dan
                                    membalas secara real-time.
                                </p>
                            </div>
                        )}
                    </main>

                    {activeConversation &&
                        (isBuyerActiveThread ? (
                            <BuyerOrderAside
                                conversation={activeConversation}
                                onReport={() => setReportOpen(true)}
                            />
                        ) : (
                            <CounterpartAside
                                conversation={activeConversation}
                                profile={profile}
                            />
                        ))}
                </div>
            </div>
        </>
    );
}

function BuyerThreadRow({
    conversation,
    active,
    currentUserId,
    index,
}: {
    conversation: ChatConversation;
    active: boolean;
    currentUserId: number;
    index: number;
}) {
    const unread = conversation.unread_count > 0;
    const preview = conversation.last_message
        ? `${conversation.last_message.sender_id === currentUserId ? 'Anda: ' : ''}${conversation.last_message.body}`
        : conversation.items_summary || 'Belum ada pesan';
    const tint = BUYER_THREAD_TINTS[index % BUYER_THREAD_TINTS.length];

    return (
        <Link
            href={chatShow(conversation.id)}
            preserveScroll
            aria-current={active ? 'page' : undefined}
            className={cn(
                'flex items-center gap-3 rounded-[22px] p-3 transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                active ? 'bg-brand-soft' : 'hover:bg-canvas',
            )}
        >
            <span
                className={cn(
                    'grid size-[42px] shrink-0 place-items-center rounded-full text-ink',
                    active ? 'bg-white' : tint,
                )}
                aria-hidden="true"
            >
                <Store className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-bold text-ink">
                        {conversation.counterpart.name}
                    </span>
                    <span className="shrink-0 text-[11px] font-medium text-subtle">
                        {formatRelativeTime(
                            conversation.last_message_at ??
                                conversation.created_at,
                        )}
                    </span>
                </span>
                <span className="flex items-center gap-2">
                    <span
                        className={cn(
                            'min-w-0 flex-1 truncate text-xs',
                            active || unread
                                ? 'font-medium text-ink'
                                : 'font-medium text-subtle',
                        )}
                    >
                        {preview}
                    </span>
                    {unread && (
                        <span className="grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full bg-brand px-1 text-[10px] font-extrabold text-white tabular-nums">
                            {conversation.unread_count}
                            <span className="sr-only"> pesan belum dibaca</span>
                        </span>
                    )}
                </span>
            </span>
        </Link>
    );
}

function BuyerOrderAside({
    conversation,
    onReport,
}: {
    conversation: ChatConversation;
    onReport: () => void;
}) {
    const stage = resolveConversationStage(conversation);
    const counter = conversationCounterLabel(conversation);
    const readyLabel =
        stage === 'ready'
            ? 'Siap diambil'
            : stage === 'collected'
              ? 'Sudah diambil'
              : stage === 'cancelled'
                ? 'Dibatalkan'
                : '±10 menit';
    const paymentLabel = conversation.order_payment
        ? `${conversation.order_payment.method} · ${formatRupiah(conversation.order_total ?? 0)}`
        : formatRupiah(conversation.order_total ?? 0);

    const rows = [
        { label: 'Status', value: ORDER_STAGE_LABEL[stage] },
        { label: 'Siap', value: readyLabel },
        { label: 'Ambil di', value: counter },
        { label: 'Pembayaran', value: paymentLabel },
    ];

    return (
        <aside
            aria-label="Tentang pesanan ini"
            className="hidden min-h-0 flex-col gap-3.5 overflow-y-auto rounded-[32px] bg-white p-[22px] xl:flex"
        >
            <h2 className="text-[15px] font-extrabold text-ink">
                Tentang pesanan ini
            </h2>

            <div className="flex flex-col items-center gap-0.5 rounded-[22px] bg-brand p-4 text-center">
                <p className="text-[10px] font-bold tracking-[1px] text-[#C7D2FE] uppercase">
                    Kode pengambilan
                </p>
                <p className="text-2xl leading-tight font-extrabold tracking-[1.5px] break-all text-white">
                    {conversation.order_code}
                </p>
            </div>

            <dl className="flex flex-col gap-2.5">
                {rows.map((row) => (
                    <div
                        key={row.label}
                        className="flex items-center justify-between gap-2 rounded-full bg-canvas px-3.5 py-2.5 text-xs"
                    >
                        <dt className="shrink-0 font-medium text-subtle">
                            {row.label}
                        </dt>
                        <dd className="min-w-0 truncate text-right font-bold text-ink tabular-nums">
                            {row.value}
                        </dd>
                    </div>
                ))}
            </dl>

            <div className="flex-1" />

            <div className="flex flex-col gap-3">
                <Link
                    href={conversation.order_url}
                    className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line bg-white text-[13px] font-bold text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    Lihat detail pesanan
                </Link>
                <button
                    type="button"
                    onClick={onReport}
                    className="rounded-full text-center text-xs font-semibold text-[#B91C1C] transition-opacity outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brand/35"
                >
                    Laporkan masalah
                </button>
            </div>
        </aside>
    );
}

function SellerThreadRow({
    conversation,
    active,
    currentUserId,
}: {
    conversation: ChatConversation;
    active: boolean;
    currentUserId: number;
}) {
    const tone = avatarTone(conversation.counterpart.id);
    const unread = conversation.unread_count > 0;
    const preview = conversation.last_message
        ? `${conversation.last_message.sender_id === currentUserId ? 'Anda: ' : ''}${conversation.last_message.body}`
        : conversation.items_summary || 'Belum ada pesan';

    return (
        <Link
            href={chatShow(conversation.id)}
            preserveScroll
            aria-current={active ? 'page' : undefined}
            className={cn(
                'flex items-center gap-2.5 rounded-full py-2 pr-3.5 pl-2 transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                active ? 'bg-brand-soft' : 'hover:bg-canvas',
            )}
        >
            <span
                className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full text-[13px] font-extrabold"
                style={{ backgroundColor: tone.background, color: tone.color }}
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
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[13px] font-bold text-ink">
                    {conversation.counterpart.name}
                    {conversation.counterpart.class
                        ? ` · ${conversation.counterpart.class}`
                        : ''}
                </span>
                <span
                    className={cn(
                        'truncate text-xs',
                        unread
                            ? 'font-semibold text-ink'
                            : 'font-medium text-subtle',
                    )}
                >
                    {preview}
                </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[11px] font-medium text-subtle">
                    {formatRelativeTime(
                        conversation.last_message_at ?? conversation.created_at,
                    )}
                </span>
                {unread && (
                    <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-extrabold text-white tabular-nums">
                        {conversation.unread_count}
                        <span className="sr-only"> pesan belum dibaca</span>
                    </span>
                )}
            </span>
        </Link>
    );
}

const PICKUP_LABEL: Record<string, string> = {
    pickup: 'Ambil sendiri',
    delivery: 'Diantar',
};

function CounterpartAside({
    conversation,
    profile,
}: {
    conversation: ChatConversation;
    profile: ChatCounterpartProfile | null;
}) {
    const tone = avatarTone(conversation.counterpart.id);
    const isSellerView = conversation.counterpart.role === 'Pembeli';
    const subtitle = [
        conversation.counterpart.role,
        conversation.counterpart.class,
    ]
        .filter(Boolean)
        .join(' · ');
    const stats = profile
        ? [
              {
                  label: isSellerView ? 'Pesanan' : 'Pesanan kamu',
                  value: profile.orders.toLocaleString('id-ID'),
              },
              {
                  label: 'Total belanja',
                  value: `Rp ${profile.spent.toLocaleString('id-ID')}`,
              },
              {
                  label: 'Biasa ambil',
                  value: profile.usual_pickup
                      ? (PICKUP_LABEL[profile.usual_pickup] ??
                        profile.usual_pickup)
                      : '—',
              },
          ]
        : [];

    return (
        <aside
            aria-label={`Tentang ${conversation.counterpart.name}`}
            className="hidden min-h-0 flex-col items-center gap-4 overflow-y-auto rounded-[32px] bg-white p-[22px] xl:flex"
        >
            <span
                className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full text-[27px] font-extrabold"
                style={{ backgroundColor: tone.background, color: tone.color }}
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
            </span>
            <div className="flex flex-col items-center gap-0.5 text-center">
                <h2 className="text-[17px] font-extrabold text-ink">
                    {conversation.counterpart.name}
                </h2>
                <p className="text-xs font-medium text-subtle">{subtitle}</p>
            </div>

            {stats.length > 0 && (
                <dl className="flex w-full flex-col gap-2">
                    {stats.map((stat) => (
                        <div
                            key={stat.label}
                            className="flex items-center gap-3 rounded-full bg-canvas px-4 py-2.5"
                        >
                            <dt className="min-w-0 flex-1 text-xs font-medium text-subtle">
                                {stat.label}
                            </dt>
                            <dd className="text-[13px] font-bold text-ink tabular-nums">
                                {stat.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}

            {profile && profile.favourites.length > 0 && (
                <>
                    <p className="w-full text-xs font-bold text-subtle">
                        Produk favorit
                    </p>
                    <ul className="flex w-full flex-col items-start gap-1.5">
                        {profile.favourites.map((item) => (
                            <li
                                key={item.name}
                                className="max-w-full truncate rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-[#3730A3]"
                            >
                                {item.name} ×{item.quantity}
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <Link
                href={conversation.order_url}
                className="mt-auto inline-flex h-11 w-full items-center justify-center rounded-full bg-canvas text-[13px] font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
                Lihat detail pesanan
            </Link>
        </aside>
    );
}
