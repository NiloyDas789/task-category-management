import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage, request, type Credentials, type FieldErrors } from './api';
import { authShell, Brand, controlClass, ErrorNotice, field, FieldError, fieldInput, fieldLabel, fieldState, primaryButton } from './ui';

const authTab = 'min-h-11 border-0 border-b-2 border-solid border-transparent bg-transparent p-1 text-[.9rem] font-[750] text-muted hover:bg-paper-hover aria-pressed:border-primary aria-pressed:text-primary';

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
        <main className={authShell}>
            <div className="grid w-[min(100%,879px)] grid-cols-2 overflow-clip rounded-shell border border-solid border-line bg-paper max-[531px]:grid-cols-1">
                <div className="flex min-h-[535px] min-w-0 flex-col items-start justify-between bg-auth-art px-8 py-7 max-[531px]:min-h-0 max-[531px]:px-5 max-[531px]:py-4">
                    <Brand />
                    <img className="h-auto w-[min(100%,365px)] self-center max-[531px]:hidden" src="/images/sign-in-clipboard.webp" alt="" width="700" height="700" />
                    <p className="text-[1.21rem] font-extrabold tracking-[-.035em] max-[531px]:hidden">Your tasks, in one place.</p>
                </div>
                <section className="mx-auto w-[min(100%,420px)] self-center px-10 pt-7 pb-9 max-[531px]:px-5 max-[531px]:pt-3 max-[531px]:pb-6" aria-labelledby="auth-title">
                    <div className="grid grid-cols-[1fr_1fr] border-0 border-b border-solid border-line" role="group" aria-label="Sign-in options">
                        <button type="button" className={authTab} onClick={() => switchMode('login')} aria-pressed={!registering} disabled={busy}>Sign in</button>
                        <button type="button" className={authTab} onClick={() => switchMode('register')} aria-pressed={registering} disabled={busy}>Register</button>
                    </div>
                    <h1 id="auth-title" className="mt-6 mb-1 text-[1.82rem] tracking-[-.045em]">{registering ? 'Create your account' : 'Welcome back'}</h1>
                    <p className="text-muted">{registering ? 'Start organizing your tasks.' : 'Sign in to your workspace.'}</p>
                    <form className="mt-5 grid gap-3" onSubmit={submit} aria-busy={busy}>
                        {message && <ErrorNotice message={message} />}
                        {registering && (
                            <div className={field}>
                                <label className={fieldLabel} htmlFor="auth-name">Name</label>
                                <input className={fieldInput} id="auth-name" name="name" autoComplete="name" required maxLength={255} {...fieldState('auth-name', errors.name)} />
                                <FieldError id="auth-name" messages={errors.name} />
                            </div>
                        )}
                        <div className={field}>
                            <label className={fieldLabel} htmlFor="auth-email">Email address</label>
                            <input className={fieldInput} id="auth-email" name="email" type="email" autoComplete="email" required maxLength={255} {...fieldState('auth-email', errors.email)} />
                            <FieldError id="auth-email" messages={errors.email} />
                        </div>
                        <div className={field}>
                            <label className={fieldLabel} htmlFor="auth-password">Password</label>
                            <div className="relative">
                                <input
                                    key={mode}
                                    className={`${fieldInput} pr-11`}
                                    id="auth-password" name="password" type={visiblePassword ? 'text' : 'password'}
                                    autoComplete={registering ? 'new-password' : 'current-password'}
                                    required minLength={registering ? 8 : undefined} maxLength={72}
                                    {...fieldState('auth-password', errors.password)}
                                />
                                <button
                                    type="button" className={`${controlClass} absolute inset-[1px_1px_1px_auto] w-[41px] rounded-control border-transparent bg-transparent p-0 text-muted hover:enabled:bg-pale`}
                                    aria-label={visiblePassword ? 'Hide password' : 'Show password'}
                                    onClick={() => setVisiblePassword(!visiblePassword)}
                                >
                                    {visiblePassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                </button>
                            </div>
                            <FieldError id="auth-password" messages={errors.password} />
                        </div>
                        {registering && (
                            <div className={field}>
                                <label className={fieldLabel} htmlFor="auth-password-confirmation">Confirm password</label>
                                <input className={fieldInput} id="auth-password-confirmation" name="password_confirmation" type={visiblePassword ? 'text' : 'password'} autoComplete="new-password" required maxLength={72} {...fieldState('auth-password-confirmation', errors.password_confirmation)} />
                                <FieldError id="auth-password-confirmation" messages={errors.password_confirmation} />
                            </div>
                        )}
                        <button className={`${primaryButton} mt-2`} disabled={busy}>
                            {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
                            <ArrowRight className="ml-auto" size={17} aria-hidden="true" />
                        </button>
                    </form>
                </section>
            </div>
        </main>
    );
}
