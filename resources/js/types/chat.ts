export type ChatMessage = {
    id: number;
    conversation_id: number;
    sender_id: number;
    sender_name: string;
    body: string;
    photo?: string | null;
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
        avatar?: string | null;
        role: string;
        class?: string | null;
    };
    muted?: boolean;
    resolved?: boolean;
    /** Only known for the open conversation. */
    blocked?: boolean;
    items_summary: string;
    items_count?: number;
    items?: { name: string; quantity: number }[];
    first_item_image?: string | null;
    item_status_codes?: string[];
    order_total?: number;
    order_payment?: {
        method: string;
        status: string;
        paid: boolean;
    };
    order_pickup?: string;
    order_pickup_location?: string | null;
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
    muted?: boolean;
    message: ChatMessage;
};

export type OrderMessagesReadEvent = {
    conversation_id: number;
    reader_id: number;
    read_at: string;
};

export type ChatCounterpartProfile = {
    orders: number;
    spent: number;
    usual_pickup: string | null;
    favourites: { name: string; quantity: number }[];
};
