import { router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { update as updatePreferences } from '@/routes/notifications/preferences';

export type NotificationPreferenceMap = Record<string, boolean>;

export type NotificationPreferenceItem = {
    type: string;
    title: string;
    hint?: string;
};

/**
 * In-app notification switches. Each toggle saves straight away (the whole
 * map, as the preferences endpoint expects) and rolls back on failure.
 */
export function NotificationPreferenceList({
    preferences,
    items,
    className,
}: {
    preferences: NotificationPreferenceMap;
    items: NotificationPreferenceItem[];
    className?: string;
}) {
    const [state, setState] = useState(preferences);
    const [saving, setSaving] = useState<string | null>(null);

    const toggle = (type: string) => {
        const previous = state;
        const next = { ...state, [type]: !state[type] };
        const rollback = () => {
            setState(previous);
            toast.error('Pengaturan notifikasi gagal disimpan.');
        };

        setState(next);
        setSaving(type);
        router.put(
            updatePreferences().url,
            {
                preferences: Object.fromEntries(
                    Object.entries(next).map(([key, enabled]) => [
                        key,
                        { in_app_enabled: enabled },
                    ]),
                ),
            },
            {
                preserveScroll: true,
                preserveState: true,
                onError: () => rollback(),
                onHttpException: () => {
                    rollback();

                    return false;
                },
                onNetworkError: () => {
                    rollback();

                    return false;
                },
                onFinish: () => setSaving(null),
            },
        );
    };

    return (
        <ul className={cn('space-y-3.5', className)}>
            {items.map((item) => {
                const enabled = state[item.type] ?? true;
                const id = `notify-${item.type}`;

                return (
                    <li key={item.type} className="flex items-center gap-3">
                        <label htmlFor={id} className="min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-ink">
                                {item.title}
                            </span>
                            {item.hint && (
                                <span className="block text-[11px] font-medium text-subtle">
                                    {item.hint}
                                </span>
                            )}
                        </label>
                        <button
                            id={id}
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            disabled={saving !== null}
                            onClick={() => toggle(item.type)}
                            className={cn(
                                'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full p-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-wait',
                                enabled ? 'bg-brand' : 'bg-line',
                            )}
                        >
                            <span
                                className={cn(
                                    'size-[18px] rounded-full bg-white transition-transform',
                                    enabled ? 'translate-x-4' : 'translate-x-0',
                                )}
                            />
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
