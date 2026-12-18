import { io } from 'socket.io-client';

const rawBackendUrl = (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim();
export const BACKEND_URL = rawBackendUrl
    ? (rawBackendUrl.startsWith('http://') || rawBackendUrl.startsWith('https://')
        ? rawBackendUrl
        : `https://${rawBackendUrl}`)
    : 'http://localhost:4000';

export const socket = io(BACKEND_URL, {
    autoConnect: true,
    auth: {},
});

export function setSocketAuthToken(token: string | null) {
    socket.auth = token ? { token } : {};
    if (socket.connected) {
        socket.disconnect().connect();
    }
}

socket.on('connect', () => {
    console.log('✅ Connected to WebSockets Live Server');
});

socket.on('disconnect', () => {
    console.log('❌ Disconnected from WebSockets Live Server');
});
