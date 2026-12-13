import { CircleAlert, ListChecks, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

export function Brand() {
    return (
        <div className="brand">
            <span className="brand-mark"><ListChecks size={21} aria-hidden="true" /></span>
            <span>TaskManager</span>
        </div>
    );
}

export function ErrorNotice({ message, retry }: { message: string; retry?: () => void }) {
    return (
        <div className="error-notice" role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{message}</span>
            {retry && <button className="text-button" onClick={retry}>Try again</button>}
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

    return <p className="field-error" id={`${id}-error`}>{messages.join(' ')}</p>;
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
            className="modal"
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
            <div className="modal-heading">
                <span className="modal-icon">{icon}</span>
                <h2 id="modal-title">{title}</h2>
                <button aria-label="Close dialog" className="icon-button modal-close" disabled={busy} onClick={close}>
                    <X size={20} aria-hidden="true" />
                </button>
            </div>
            {children}
        </dialog>
    );
}
