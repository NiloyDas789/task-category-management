import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage, statusLabels, statuses, type Category, type FieldErrors, type Task, type TaskInput, type TaskStatus } from './api';
import { ErrorNotice, FieldError, fieldState, Modal } from './ui';

export function TaskDialog({ task, categories, close, save }: {
    task?: Task;
    categories: Category[];
    close: () => void;
    save: (input: TaskInput) => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<FieldErrors>({});
    const [message, setMessage] = useState('');

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;

        const values = new FormData(event.currentTarget);
        const input: TaskInput = {
            title: String(values.get('title')),
            description: String(values.get('description')) || null,
            category_id: Number(values.get('category_id')),
            due_date: String(values.get('due_date')) || null,
            status: values.get('status') as TaskStatus,
        };

        setBusy(true);
        setErrors({});
        setMessage('');
        try {
            await save(input);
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
        <Modal title={task ? 'Edit task' : 'Create new task'} icon={task ? <Pencil size={17} /> : <Plus size={20} />} busy={busy} close={close}>
            <form className="task-form" onSubmit={submit} aria-busy={busy}>
                {message && <ErrorNotice message={message} />}
                <fieldset className="task-form-fields" disabled={busy}>
                    <legend className="sr-only">Task details</legend>
                    <div className="field">
                        <label htmlFor="task-title">Title <span className="required-mark" aria-hidden="true">*</span></label>
                        <input id="task-title" name="title" defaultValue={task?.title} required maxLength={255} data-initial-focus {...fieldState('task-title', errors.title)} />
                        <FieldError id="task-title" messages={errors.title} />
                    </div>
                    <div className="field">
                        <label htmlFor="task-description">Description</label>
                        <textarea id="task-description" name="description" defaultValue={task?.description ?? ''} rows={3} maxLength={10000} {...fieldState('task-description', errors.description)} />
                        <FieldError id="task-description" messages={errors.description} />
                    </div>
                    <div className="form-pair">
                        <div className="field">
                            <label htmlFor="task-category">Category <span className="required-mark" aria-hidden="true">*</span></label>
                            <select id="task-category" name="category_id" defaultValue={task?.category_id ?? ''} required {...fieldState('task-category', errors.category_id)}>
                                <option value="" disabled>Select a category</option>
                                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                            </select>
                            <FieldError id="task-category" messages={errors.category_id} />
                        </div>
                        <div className="field">
                            <label htmlFor="task-date">Due date</label>
                            <input id="task-date" type="date" name="due_date" defaultValue={task?.due_date ?? ''} min="1000-01-01" max="9999-12-31" {...fieldState('task-date', errors.due_date)} />
                            <FieldError id="task-date" messages={errors.due_date} />
                        </div>
                    </div>
                    <fieldset className="status-field" {...fieldState('task-status', errors.status)}>
                        <legend>Status</legend>
                        <div className="status-options">
                            {statuses.map((status) => (
                                <label key={status}>
                                    <input type="radio" name="status" value={status} defaultChecked={status === (task?.status ?? 'pending')} />
                                    {statusLabels[status]}
                                </label>
                            ))}
                        </div>
                        <FieldError id="task-status" messages={errors.status} />
                    </fieldset>
                </fieldset>
                <div className="modal-actions">
                    <button className="button button-secondary" type="button" onClick={close} disabled={busy}>Cancel</button>
                    <button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button>
                </div>
            </form>
        </Modal>
    );
}

export function DeleteDialog({ task, close, remove }: {
    task: Task;
    close: () => void;
    remove: () => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;

        setBusy(true);
        setMessage('');
        try {
            await remove();
        } catch (error) {
            setMessage(errorMessage(error));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Modal title="Delete task?" icon={<Trash2 size={17} />} busy={busy} close={close}>
            <form className="delete-form" onSubmit={submit} aria-busy={busy}>
                <p>Permanently delete <strong>{task.title}</strong>?</p>
                {message && <ErrorNotice message={message} />}
                <div className="modal-actions">
                    <button className="button button-secondary" type="button" onClick={close} disabled={busy} data-initial-focus>Cancel</button>
                    <button className="button button-danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete task'}</button>
                </div>
            </form>
        </Modal>
    );
}
