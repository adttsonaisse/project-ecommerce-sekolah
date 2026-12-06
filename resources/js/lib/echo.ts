import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { getCsrfHeaders } from '@/lib/csrf';

let echoInstance: Echo<'reverb'> | null = null;

export function getEcho(): Echo<'reverb'> | null {
    if (typeof window === 'undefined') {
        return null;
    }

    const appKey = import.meta.env.VITE_REVERB_APP_KEY;

    if (!appKey) {
        return null;
    }

    if (echoInstance) {
        return echoInstance;
    }

    window.Pusher = Pusher;

    const scheme = import.meta.env.VITE_REVERB_SCHEME ?? 'http';
    const useTls = scheme === 'https';
    const port = Number(
        import.meta.env.VITE_REVERB_PORT || (useTls ? 443 : 8080),
    );
    const host = import.meta.env.VITE_REVERB_HOST || window.location.hostname;

    echoInstance = new Echo<'reverb'>({
        broadcaster: 'reverb',
        key: appKey,
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS: useTls,
        enabledTransports: ['ws', 'wss'],
        authorizer: (channel) => ({
            authorize: (socketId, callback) => {
                fetch('/broadcasting/auth', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        ...getCsrfHeaders(),
                    },
                    body: JSON.stringify({
                        socket_id: socketId,
                        channel_name: channel.name,
                    }),
                })
                    .then(async (response) => {
                        if (!response.ok) {
                            throw new Error(
                                `Broadcasting auth failed (${response.status})`,
                            );
                        }

                        const data = await response.json();
                        callback(null, data);
                    })
                    .catch((error: unknown) => {
                        callback(
                            error instanceof Error
                                ? error
                                : new Error('Broadcasting auth error'),
                            null,
                        );
                    });
            },
        }),
    });

    return echoInstance;
}

export function disconnectEcho(): void {
    if (!echoInstance) {
        return;
    }

    echoInstance.disconnect();
    echoInstance = null;
}
