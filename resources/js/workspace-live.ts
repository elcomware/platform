import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
export function watch(id: number, changed: () => void) {
    const echo = new Echo({
        broadcaster: 'reverb',
        Pusher,
        key: import.meta.env.VITE_REVERB_APP_KEY,
        wsHost: import.meta.env.VITE_REVERB_HOST,
        wsPort: Number(import.meta.env.VITE_REVERB_PORT),
        wssPort: Number(import.meta.env.VITE_REVERB_PORT),
        forceTLS: import.meta.env.VITE_REVERB_SCHEME === 'https',
        enabledTransports: ['ws', 'wss'],
    });
    echo.private('workspace.' + id).listen('.note.added', changed);
    return () => echo.disconnect();
}
