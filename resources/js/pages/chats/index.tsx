import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    MessageCircle,
    Package,
    Search,
    SquarePen,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { OrderChatPanel } from '@/components/chat/order-chat-panel';
import { Button } from '@/components/ui/button';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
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

function formatRelativeTime(value: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) {
        return 'Baru saja';
    }

    if (diffMins < 60) {
        return `${diffMins} mnt`;
    }

    const diffHours = Math.floor(diffMins / 60);

    if (diffHours < 24) {
        return `${diffHours} jam`;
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
    const { auth } = usePage().props;
    const currentUserId = auth.user?.id ?? 0;
    const role = auth.user?.role;

    const [conversations, setConversations] =
        useState<ChatConversation[]>(initialConversations);
    const [searchQuery, setSearchQuery] = useState('');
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
        role === 'seller' ? sellerOrdersIndex() : ordersIndex();
    const unreadThreads = conversations.filter(
        (conversation) => conversation.unread_count > 0,
    ).length;
    const visibleConversations = filteredConversations.filter(
        (conversation) => {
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
    const inboxTitle = role === 'seller' ? 'Chat pembeli' : 'Chat penjual';

    return (
        <>
            <Head
                title={
                    activeConversation
                        ? `Chat ${activeConversation.counterpart.name}`
                        : 'Chat Pesanan'
                }
            />

            <div className="w-full px-4 pt-1 pb-4 sm:px-5 md:py-5">
                <div
                    className={cn(
                        'grid h-[calc(100dvh-12rem)] min-h-[30rem] gap-5 sm:h-[calc(100dvh-13rem)] md:h-[calc(100dvh-2.5rem)] lg:grid-cols-[330px_minmax(0,1fr)]',
                        activeConversation &&
                            'xl:grid-cols-[330px_minmax(0,1fr)_280px]',
                    )}
                >
                    {/* Inbox */}
                    <aside
                        aria-label="Daftar percakapan"
                        className={cn(
                            'min-h-0 flex-col gap-2 overflow-hidden rounded-[32px] bg-white p-4',
                            activeConversation ? 'hidden lg:flex' : 'flex',
                        )}
                    >
                        <div className="flex items-center gap-2 px-1.5 pt-1 pb-1.5">
                            <h1 className="min-w-0 flex-1 text-[22px] font-extrabold text-ink">
                                {inboxTitle}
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

                        <label className="flex items-center gap-2.5 rounded-full bg-canvas px-4 py-[11px] focus-within:ring-2 focus-within:ring-brand">
                            <Search
                                className="size-[15px] shrink-0 text-subtle"
                                aria-hidden="true"
                            />
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                type="search"
                                placeholder={
                                    role === 'seller'
                                        ? 'Cari pembeli atau no. pesanan'
                                        : 'Cari toko atau no. pesanan'
                                }
                                aria-label="Cari percakapan"
                                className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-[#94A3B8]"
                            />
                        </label>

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

                        <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1">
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
                                        inboxTab !== 'all'
                                            ? 'Percakapan tidak ditemukan'
                                            : 'Belum ada percakapan'}
                                    </p>
                                    <p className="mt-1 text-xs text-subtle">
                                        {searchQuery.trim() ||
                                        inboxTab !== 'all'
                                            ? 'Coba kata kunci atau filter lain.'
                                            : 'Buka detail pesanan lalu klik tombol Chat untuk menghubungi penjual atau pembeli.'}
                                    </p>
                                    {!searchQuery.trim() &&
                                        inboxTab === 'all' && (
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
                            ) : (
                                visibleConversations.map((conv) => (
                                    <ThreadRow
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
                            'min-h-0 flex-col overflow-hidden rounded-[32px] bg-white',
                            activeConversation ? 'flex' : 'hidden lg:flex',
                        )}
                    >
                        {activeConversation ? (
                            <>
                                <div className="flex items-center justify-between gap-2 bg-white px-3 pt-2 lg:hidden">
                                    <Button
                                        asChild
                                        variant="ghost"
                                        size="sm"
                                        className="h-9 gap-1.5 rounded-full px-3 text-xs text-brand"
                                    >
                                        <Link href={chatsIndex()}>
                                            <ArrowLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            Daftar chat
                                        </Link>
                                    </Button>
                                </div>
                                <div className="min-h-0 flex-1">
                                    <OrderChatPanel
                                        key={activeConversation.id}
                                        conversation={activeConversation}
                                        initialMessages={messages}
                                        currentUserId={currentUserId}
                                        onConversationActivity={
                                            handlePanelActivity
                                        }
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center bg-[#FAFBFC] px-6 text-center">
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

                    {activeConversation && (
                        <CounterpartAside
                            conversation={activeConversation}
                            profile={profile}
                        />
                    )}
                </div>
            </div>
        </>
    );
}

function ThreadRow({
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
                className="grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-extrabold"
                style={{ backgroundColor: tone.background, color: tone.color }}
                aria-hidden="true"
            >
                {initialsOf(conversation.counterpart.name)}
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
                className="grid size-20 shrink-0 place-items-center rounded-full text-[27px] font-extrabold"
                style={{ backgroundColor: tone.background, color: tone.color }}
                aria-hidden="true"
            >
                {initialsOf(conversation.counterpart.name)}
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
