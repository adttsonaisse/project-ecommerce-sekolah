import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, MessageCircle, Package, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { OrderChatPanel } from '@/components/chat/order-chat-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WorkspaceStatusBadge } from '@/components/workspace';
import { cn } from '@/lib/utils';
import { index as chatsIndex, show as chatShow } from '@/routes/chats';
import { index as ordersIndex } from '@/routes/orders';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import type {
    ChatConversation,
    ChatMessage,
    OrderMessageSentEvent,
} from '@/types/chat';

type ChatsPageProps = {
    conversations: ChatConversation[];
    activeConversation: ChatConversation | null;
    messages: ChatMessage[];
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

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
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
}: ChatsPageProps) {
    const { auth } = usePage().props;
    const currentUserId = auth.user?.id ?? 0;
    const role = auth.user?.role;

    const [conversations, setConversations] =
        useState<ChatConversation[]>(initialConversations);
    const [searchQuery, setSearchQuery] = useState('');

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

    return (
        <>
            <Head
                title={
                    activeConversation
                        ? `Chat ${activeConversation.counterpart.name}`
                        : 'Chat Pesanan'
                }
            />

            <div className="mx-auto w-full max-w-[1440px] px-4 pt-1 pb-4 sm:px-5 lg:pt-2">
                <div className="grid h-[calc(100dvh-12rem)] min-h-[30rem] gap-5 sm:h-[calc(100dvh-13rem)] lg:h-[calc(100dvh-7.5rem)] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_300px]">
                    {/* Conversation Sidebar */}
                    <aside
                        className={cn(
                            'min-h-0 flex-col overflow-hidden rounded-[32px] bg-white',
                            activeConversation ? 'hidden lg:flex' : 'flex',
                        )}
                    >
                        <div className="p-4 pb-2 sm:p-5 sm:pb-2">
                            <div className="flex items-center justify-between gap-2">
                                <h1 className="text-xl font-extrabold text-ink">
                                    Chat Pesanan
                                </h1>
                                <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-extrabold text-white tabular-nums">
                                    {conversations.length}
                                </span>
                            </div>
                            <div className="relative mt-3">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
                                    aria-hidden="true"
                                />
                                <Input
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)
                                    }
                                    placeholder="Cari nama atau nomor TRX..."
                                    aria-label="Cari percakapan"
                                    className="h-11 rounded-full pl-9 text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex-1 space-y-1 overflow-y-auto p-2 sm:px-3">
                            {filteredConversations.length === 0 ? (
                                <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
                                    <div className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                                        <MessageCircle
                                            className="size-6"
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <p className="mt-3 text-sm font-semibold text-ink">
                                        {searchQuery.trim()
                                            ? 'Percakapan tidak ditemukan'
                                            : 'Belum ada percakapan'}
                                    </p>
                                    <p className="mt-1 text-xs text-subtle">
                                        {searchQuery.trim()
                                            ? 'Coba kata kunci atau nomor pesanan lain.'
                                            : 'Buka detail pesanan lalu klik tombol Chat untuk menghubungi penjual atau pembeli.'}
                                    </p>
                                    {!searchQuery.trim() && (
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
                                filteredConversations.map((conv) => {
                                    const isActive =
                                        activeConversation?.id === conv.id;

                                    return (
                                        <Link
                                            key={conv.id}
                                            href={chatShow(conv.id)}
                                            preserveScroll
                                            className={cn(
                                                'flex items-start gap-3 rounded-[20px] px-3 py-3 transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                                isActive
                                                    ? 'bg-brand-soft'
                                                    : 'hover:bg-canvas',
                                            )}
                                        >
                                            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-brand ring-1 ring-line">
                                                {getInitials(
                                                    conv.counterpart.name,
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="truncate text-sm font-bold text-ink">
                                                        {conv.counterpart.name}
                                                    </p>
                                                    <span className="shrink-0 text-[11px] text-subtle">
                                                        {formatRelativeTime(
                                                            conv.last_message_at ??
                                                                conv.created_at,
                                                        )}
                                                    </span>
                                                </div>

                                                <div className="mt-0.5 flex items-center gap-1.5">
                                                    <span className="truncate rounded-full bg-canvas px-2 py-0.5 text-[10px] font-bold text-ink">
                                                        {conv.order_code}
                                                    </span>
                                                    <span className="text-[11px] text-subtle">
                                                        {conv.counterpart.role}
                                                    </span>
                                                </div>

                                                <div className="mt-1 flex items-center justify-between gap-2">
                                                    <p className="truncate text-xs text-subtle">
                                                        {conv.last_message
                                                            ? `${conv.last_message.sender_id === currentUserId ? 'Anda: ' : ''}${conv.last_message.body}`
                                                            : conv.items_summary ||
                                                              'Belum ada pesan'}
                                                    </p>
                                                    {conv.unread_count > 0 && (
                                                        <span className="min-w-5 shrink-0 rounded-full bg-brand px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold text-white tabular-nums">
                                                            {conv.unread_count}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </Link>
                                    );
                                })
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
                                <div className="flex items-center justify-between gap-2 border-b border-line bg-white px-3 py-2 lg:hidden">
                                    <Button
                                        asChild
                                        variant="ghost"
                                        size="sm"
                                        className="h-9 gap-1.5 px-2 text-xs text-brand"
                                    >
                                        <Link href={chatsIndex()}>
                                            <ArrowLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            Daftar Chat
                                        </Link>
                                    </Button>
                                    <WorkspaceStatusBadge
                                        status={
                                            activeConversation.order_status.code
                                        }
                                        label={
                                            activeConversation.order_status
                                                .label
                                        }
                                    />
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
                            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                                <div className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
                                    <MessageCircle
                                        className="size-7"
                                        aria-hidden="true"
                                    />
                                </div>
                                <h2 className="mt-4 text-lg font-extrabold text-ink">
                                    Pilih Percakapan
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
                        <ChatOrderAside conversation={activeConversation} />
                    )}
                </div>
            </div>
        </>
    );
}

function ChatOrderAside({ conversation }: { conversation: ChatConversation }) {
    return (
        <aside
            aria-label="Tentang pesanan ini"
            className="hidden min-h-0 flex-col gap-4 overflow-y-auto rounded-[32px] bg-white p-5 xl:flex"
        >
            <h2 className="text-base font-extrabold text-ink">
                Tentang pesanan ini
            </h2>

            <div className="rounded-[24px] bg-brand px-4 py-5 text-center text-white">
                <p className="text-[10px] font-bold tracking-[1px] text-white/80 uppercase">
                    Kode pesanan
                </p>
                <p className="mt-1 text-lg font-extrabold tracking-[1px] break-all">
                    {conversation.order_code}
                </p>
            </div>

            <dl className="flex flex-col gap-2">
                <ChatOrderRow label="Status">
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-strong">
                        {conversation.order_status.label}
                    </span>
                </ChatOrderRow>
                <ChatOrderRow label="Dengan">
                    {conversation.counterpart.name}
                </ChatOrderRow>
                {conversation.items_summary && (
                    <ChatOrderRow label="Barang">
                        {conversation.items_summary}
                    </ChatOrderRow>
                )}
            </dl>

            <div className="mt-auto">
                <Button
                    asChild
                    variant="outline"
                    className="h-11 w-full border-line text-ink hover:bg-canvas"
                >
                    <Link href={conversation.order_url}>
                        Lihat detail pesanan
                    </Link>
                </Button>
            </div>
        </aside>
    );
}

function ChatOrderRow({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex items-start justify-between gap-3 rounded-[16px] bg-canvas px-3.5 py-3">
            <dt className="shrink-0 text-xs font-semibold text-subtle">
                {label}
            </dt>
            <dd className="min-w-0 text-right text-xs font-bold break-words text-ink">
                {children}
            </dd>
        </div>
    );
}
