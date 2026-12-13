import { CircleAlert, ListChecks, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { TaskStatus } from './api';

export const controlClass = 'inline-flex items-center justify-center gap-2 border border-solid transition-[background-color,color,box-shadow] duration-140';
const buttonClass = `${controlClass} min-h-11 rounded-control px-4 py-2 text-[.9rem] font-bold whitespace-nowrap`;
export const primaryButton = `${buttonClass} border-transparent bg-primary text-paper hover:enabled:bg-primary-hover active:enabled:bg-primary-hover`;
export const secondaryButton = `${buttonClass} border-line bg-paper hover:enabled:bg-pale`;
export const dangerButton = `${buttonClass} border-error bg-transparent text-error hover:enabled:bg-error-bg hover:enabled:text-error-hover`;
export const iconButton = `${controlClass} min-h-11 w-11 rounded-control border-transparent p-0`;
export const field = 'grid min-w-0 content-start gap-1';
export const fieldLabel = 'text-[.87rem] font-[750]';
export const fieldInput = 'min-h-11 w-full min-w-0 rounded-control border border-solid border-input bg-paper px-3 py-2 text-ink aria-invalid:border-error';
export const notice = 'flex items-center gap-2 rounded-control p-3 text-[.9rem]';
export const authShell = 'grid min-h-svh place-items-center bg-auth p-5';

export const statusTone: Record<TaskStatus, string> = {
    pending: 'bg-pending-bg text-pending',
    in_progress: 'bg-progress-bg text-progress',
    completed: 'bg-complete-bg text-complete',
};

const categoryTones = new Map([
    ['work', statusTone.in_progress],
    ['personal', statusTone.completed],
    ['urgent', 'bg-error-bg text-error'],
    ['errands', 'bg-errands-bg text-errands'],
]);

export function categoryTone(name: string) {
    return categoryTones.get(name.toLowerCase());
}

export function Brand({ className = '' }: { className?: string }) {
    return (
        <div className={`flex items-center gap-3 text-[1.13rem] font-extrabold tracking-[-.035em] whitespace-nowrap ${className}`}>
            <span className="grid size-[35px] place-items-center rounded-[10px] bg-primary text-paper">
                <ListChecks size={21} aria-hidden="true" />
            </span>
            <span>TaskManager</span>
        </div>
    );
}

export function ErrorNotice({ message, retry, className = '' }: { message: string; retry?: () => void; className?: string }) {
    return (
        <div className={`${notice} bg-error-bg text-error ${className}`} role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{message}</span>
            {retry && <button className="ml-auto border-0 bg-transparent p-1 font-[750] underline" onClick={retry}>Try again</button>}
        </div>
    );
}

export function fieldState(id: string, messages?: string[]) {
    return {
        'aria-invalid': messages?.length ? true : undefined,
        'aria-describedby': messages?.length ? `${id}-error` : undefined,
    } as const;
}

export function FieldError({ id, messages }: { id: string; messages?: string[] }) {
    if (!messages?.length) return null;

    return <p className="text-[.81rem] text-error" id={`${id}-error`}>{messages.join(' ')}</p>;
}

export function Modal({ title, icon, busy, close, children }: {
    title: string;
    icon: ReactNode;
    busy: boolean;
    close: () => void;
    children: ReactNode;
}) {
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current;
        const trigger = document.activeElement;

        element?.showModal();
        element?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();

        return () => {
            element?.close();
            if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
        };
    }, []);

    return (
        <dialog
            className="task-modal fixed inset-0 m-auto h-fit max-h-[calc(100dvh_-_26px)] w-[min(520px,calc(100%_-_26px))] overflow-auto rounded-panel border-0 bg-paper p-5 text-ink shadow-[0_18px_65px_var(--color-modal-shadow)]"
            ref={dialog}
            aria-labelledby="modal-title"
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) close();
            }}
            onClick={(event) => {
                if (event.target !== event.currentTarget || busy) return;
                const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
                if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
            }}
        >
            <div className="mb-3 flex items-center gap-2">
                <span className="grid size-[33px] place-items-center rounded-[10px] bg-primary text-paper">{icon}</span>
                <h2 id="modal-title" className="text-[1.17rem] tracking-[-.027em]">{title}</h2>
                <button aria-label="Close dialog" className={`${iconButton} ml-auto bg-transparent hover:enabled:bg-pale`} disabled={busy} onClick={close}>
                    <X size={20} aria-hidden="true" />
                </button>
            </div>
            {children}
        </dialog>
    );
}
