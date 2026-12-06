export type ChatMessage = {
    id: number;
    conversation_id: number;
    sender_id: number;
    sender_name: string;
    body: string;
    read_at: string | null;
    created_at: string | null;
};

export type ChatConversation = {
    id: number;
    order_id: number;
    order_code: string;
    order_status: {
        code: string;
        label: string;
    };
    order_url: string;
    buyer_id: number;
    seller_id: number;
    counterpart: {
        id: number;
        name: string;
        role: string;
    };
    items_summary: string;
    unread_count: number;
    last_message: ChatMessage | null;
    last_message_at: string | null;
    created_at: string | null;
};

export type OrderChatSellerTarget = {
    seller_id: number;
    seller_name: string;
    conversation_id: number | null;
    unread_count: number;
    items_summary: string;
};

export type OrderMessageSentEvent = {
    conversation_id: number;
    order_id: number;
    order_code: string;
    recipient_unread_count: number;
    message: ChatMessage;
};

export type OrderMessagesReadEvent = {
    conversation_id: number;
    reader_id: number;
    read_at: string;
};
