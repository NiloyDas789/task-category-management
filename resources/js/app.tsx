import '@fontsource-variable/dm-sans';
import '../css/app.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ApiError, errorMessage, request, type Credentials, type User } from './api';
import { AuthForm } from './AuthForm';
import { Dashboard } from './Dashboard';
import { authShell, Brand, ErrorNotice } from './ui';

const storageKey = 'task-manager-token';

function App() {
    const [token, setToken] = useState(() => sessionStorage.getItem(storageKey));
    const activeToken = useRef(token);
    const [user, setUser] = useState<User>();
    const [verifyError, setVerifyError] = useState('');
    const [retry, setRetry] = useState(0);

    const endSession = useCallback(() => {
        if (!token || activeToken.current !== token) return;

        activeToken.current = null;
        if (sessionStorage.getItem(storageKey) === token) {
            sessionStorage.removeItem(storageKey);
        }

        setToken(null);
        setUser(undefined);
        setVerifyError('');
    }, [token]);

    useEffect(() => {
        if (!token || user) return;
        const controller = new AbortController();

        request<{ user: User }>('/me', { token, signal: controller.signal })
            .then(({ user }) => {
                if (!controller.signal.aborted) setUser(user);
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                if (error instanceof ApiError && error.status === 401) endSession();
                else setVerifyError(errorMessage(error));
            });

        return () => controller.abort();
    }, [endSession, retry, token, user]);

    function startSession(credentials: Credentials) {
        sessionStorage.setItem(storageKey, credentials.token);
        activeToken.current = credentials.token;
        setToken(credentials.token);
        setUser(credentials.user);
    }

    if (!token) return <AuthForm onSuccess={startSession} />;
    if (user) return <Dashboard user={user} token={token} endSession={endSession} />;

    return (
        <main className={`${authShell} content-center gap-5`}>
            <Brand />
            {verifyError ? (
                <ErrorNotice message={verifyError} retry={() => { setVerifyError(''); setRetry(retry + 1); }} />
            ) : (
                <p role="status">Checking your sign-in…</p>
            )}
        </main>
    );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
