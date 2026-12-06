import { usePage } from '@inertiajs/react';
import { useEffect, useSyncExternalStore } from 'react';

type LiveUnreadOverride = {
    forPropCount: number;
    value: number;
} | null;

let liveOverride: LiveUnreadOverride = null;
let latestPropCount = 0;
let activeConversationId: number | null = null;
const listeners = new Set<() => void>();

function emit(): void {
    for (const listener of listeners) {
        listener();
    }
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot(): LiveUnreadOverride {
    return liveOverride;
}

export function setChatUnreadCount(value: number): void {
    liveOverride = {
        forPropCount: latestPropCount,
        value: Math.max(0, value),
    };
    emit();
}

export function useChatUnreadCount(): number {
    const propCount = usePage().props.chatBadge?.unreadCount ?? 0;

    useEffect(() => {
        latestPropCount = propCount;
    }, [propCount]);

    const override = useSyncExternalStore(subscribe, getSnapshot, () => null);

    if (override && override.forPropCount === propCount) {
        return override.value;
    }

    return propCount;
}

export function setActiveChatConversationId(id: number | null): void {
    activeConversationId = id;
}

export function getActiveChatConversationId(): number | null {
    return activeConversationId;
}
