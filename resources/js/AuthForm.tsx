import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage, request, type Credentials, type FieldErrors } from './api';
import { Brand, ErrorNotice, FieldError, fieldState } from './ui';

export function AuthForm({ onSuccess }: { onSuccess: (credentials: Credentials) => void }) {
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [visiblePassword, setVisiblePassword] = useState(false);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<FieldErrors>({});
    const [message, setMessage] = useState('');
    const registering = mode === 'register';

    function switchMode(next: typeof mode) {
        if (mode === next || busy) return;
        setMode(next);
        setErrors({});
        setMessage('');
        setVisiblePassword(false);
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;

        setBusy(true);
        setErrors({});
        setMessage('');
        const body = Object.fromEntries(new FormData(event.currentTarget));

        try {
            onSuccess(await request<Credentials>(`/${mode}`, { method: 'POST', body }));
        } catch (error) {
            if (error instanceof ApiError && Object.keys(error.errors).length) {
                setErrors(error.errors);
            } else {
                setMessage(errorMessage(error));
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="auth-shell">
            <div className="auth-layout">
                <div className="auth-art">
                    <Brand />
                    <img src="/images/sign-in-clipboard.webp" alt="" width="700" height="700" />
                    <p>Your tasks, in one place.</p>
                </div>
                <section className="auth-panel" aria-labelledby="auth-title">
                    <div className="auth-tabs" role="group" aria-label="Sign-in options">
                        <button type="button" onClick={() => switchMode('login')} aria-pressed={!registering} disabled={busy}>Sign in</button>
                        <button type="button" onClick={() => switchMode('register')} aria-pressed={registering} disabled={busy}>Register</button>
                    </div>
                    <h1 id="auth-title">{registering ? 'Create your account' : 'Welcome back'}</h1>
                    <p className="muted">{registering ? 'Start organizing your tasks.' : 'Sign in to your workspace.'}</p>
                    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
                        {message && <ErrorNotice message={message} />}
                        {registering && (
                            <div className="field">
                                <label htmlFor="auth-name">Name</label>
                                <input id="auth-name" name="name" autoComplete="name" required maxLength={255} {...fieldState('auth-name', errors.name)} />
                                <FieldError id="auth-name" messages={errors.name} />
                            </div>
                        )}
                        <div className="field">
                            <label htmlFor="auth-email">Email address</label>
                            <input id="auth-email" name="email" type="email" autoComplete="email" required maxLength={255} {...fieldState('auth-email', errors.email)} />
                            <FieldError id="auth-email" messages={errors.email} />
                        </div>
                        <div className="field">
                            <label htmlFor="auth-password">Password</label>
                            <div className="password-control">
                                <input
                                    key={mode}
                                    id="auth-password" name="password" type={visiblePassword ? 'text' : 'password'}
                                    autoComplete={registering ? 'new-password' : 'current-password'}
                                    required minLength={registering ? 8 : undefined} maxLength={72}
                                    {...fieldState('auth-password', errors.password)}
                                />
                                <button
                                    type="button" className="icon-button"
                                    aria-label={visiblePassword ? 'Hide password' : 'Show password'}
                                    onClick={() => setVisiblePassword(!visiblePassword)}
                                >
                                    {visiblePassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                </button>
                            </div>
                            <FieldError id="auth-password" messages={errors.password} />
                        </div>
                        {registering && (
                            <div className="field">
                                <label htmlFor="auth-password-confirmation">Confirm password</label>
                                <input id="auth-password-confirmation" name="password_confirmation" type={visiblePassword ? 'text' : 'password'} autoComplete="new-password" required maxLength={72} {...fieldState('auth-password-confirmation', errors.password_confirmation)} />
                                <FieldError id="auth-password-confirmation" messages={errors.password_confirmation} />
                            </div>
                        )}
                        <button className="button button-primary auth-submit" disabled={busy}>
                            {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
                            <ArrowRight size={17} aria-hidden="true" />
                        </button>
                    </form>
                </section>
            </div>
        </main>
    );
}
