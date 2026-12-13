import { BriefcaseBusiness, Check, CircleCheck, Clock3, Flame, Heart, LayoutGrid, ListTodo, LogOut, Play, Plus, RotateCcw, Search, ShoppingBasket, Tag, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, errorMessage, request, statusLabels, statuses, type Category, type Task, type TaskInput, type TaskStatus, type User } from './api';
import { DeleteDialog, TaskDialog } from './TaskDialogs';
import { Brand, ErrorNotice } from './ui';
import { useApiData } from './useApiData';

const TaskGrid = lazy(() => import('./TaskGrid'));
type Filters = { status: '' | TaskStatus; category: string; search: string };
type Overlay = { kind: 'create' } | { kind: 'edit' | 'delete'; task: Task };
const categoryIcons: Record<string, LucideIcon> = { work: BriefcaseBusiness, personal: Heart, urgent: Flame, errands: ShoppingBasket };
const noFilters: Filters = { status: '', category: '', search: '' };

function filtersFromUrl(): Filters {
    const params = new URLSearchParams(window.location.search);
    const status = statuses.find((value) => value === params.get('status')) ?? '';
    const category = Number(params.get('category_id'));

    return {
        status,
        category: Number.isSafeInteger(category) && category > 0 ? String(category) : '',
        search: params.get('q') ?? '',
    };
}

function useFilters() {
    const [filters, setFilters] = useState(filtersFromUrl);

    useEffect(() => {
        const restore = () => setFilters(filtersFromUrl());
        window.addEventListener('popstate', restore);
        return () => window.removeEventListener('popstate', restore);
    }, []);

    function change(values: Filters, replace = false) {
        const url = new URL(window.location.href);
        Object.entries({ status: values.status, category_id: values.category, q: values.search }).forEach(([key, value]) => {
            if (value) url.searchParams.set(key, value);
            else url.searchParams.delete(key);
        });

        if (url.href !== window.location.href) {
            if (replace) window.history.replaceState(null, '', url);
            else window.history.pushState(null, '', url);
        }
        setFilters(values);
    }

    return [filters, change] as const;
}

function LoadingGrid() {
    return (
        <div className="loading-grid" role="status">
            <span className="sr-only">Loading tasks…</span>
            {Array.from({ length: 6 }, (_, index) => (
                <div className="skeleton-row" aria-hidden="true" key={index}><span /><span /><span /></div>
            ))}
        </div>
    );
}

const summary = [
    { value: '', label: 'Total tasks', icon: ListTodo, tone: 'total' },
    { value: 'pending', label: 'Pending', icon: Clock3, tone: 'pending' },
    { value: 'in_progress', label: 'In progress', icon: Play, tone: 'in_progress' },
    { value: 'completed', label: 'Completed', icon: CircleCheck, tone: 'completed' },
] as const;

export function Dashboard({ user, token, endSession }: { user: User; token: string; endSession: () => void }) {
    const [filters, changeFilters] = useFilters();
    const [revision, setRevision] = useState(0);
    const [categoryRevision, setCategoryRevision] = useState(0);
    const [completing, setCompleting] = useState<number | null>(null);
    const [signingOut, setSigningOut] = useState(false);
    const [overlay, setOverlay] = useState<Overlay>();
    const [actionError, setActionError] = useState('');
    const [actionStatus, setActionStatus] = useState('');
    const search = useRef<HTMLInputElement>(null);

    useEffect(() => {
        function focusSearch(event: KeyboardEvent) {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
                event.preventDefault();
                search.current?.focus();
            }
        }
        document.addEventListener('keydown', focusSearch);
        return () => document.removeEventListener('keydown', focusSearch);
    }, []);

    const query = new URLSearchParams();
    if (filters.status) query.set('status', filters.status);
    if (filters.category) query.set('category_id', filters.category);
    const filterPath = query.size ? `/tasks?${query}` : null;
    const categories = useApiData<Category[]>('/categories', token, categoryRevision, endSession);
    const allTasks = useApiData<Task[]>('/tasks', token, revision, endSession);
    const filteredTasks = useApiData<Task[]>(filterPath, token, revision, endSession);
    const list = filterPath ? filteredTasks : allTasks;
    const categoriesAvailable = Boolean(categories.data?.length);
    const hasFilters = Boolean(filterPath || filters.search.trim());
    const searchText = filters.search.trim().toLowerCase();
    const visibleTasks = useMemo(() => list.data?.filter(({ title, description }) =>
        title.toLowerCase().includes(searchText) || description?.toLowerCase().includes(searchText),
    ), [list.data, searchText]);
    const counts = useMemo(() => {
        const totals = { '': 0, pending: 0, in_progress: 0, completed: 0 };
        for (const task of allTasks.data ?? []) {
            totals['']++;
            totals[task.status]++;
        }
        return totals;
    }, [allTasks.data]);

    function refreshTasks() {
        setRevision((current) => current + 1);
    }

    async function mutate(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: object) {
        try {
            await request(path, { method, body, token });
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) endSession();
            throw error;
        }
        refreshTasks();
    }

    async function save(input: TaskInput) {
        if (overlay?.kind === 'edit') {
            await mutate(`/tasks/${overlay.task.id}`, 'PUT', input);
            setActionStatus('Task updated.');
        } else {
            await mutate('/tasks', 'POST', input);
            setActionStatus('Task created.');
        }
        setOverlay(undefined);
    }

    async function remove(task: Task) {
        await mutate(`/tasks/${task.id}`, 'DELETE');
        setActionStatus('Task deleted.');
        setOverlay(undefined);
    }

    async function complete(task: Task) {
        if (completing !== null) return;
        setCompleting(task.id);
        setActionError('');
        setActionStatus('');
        try {
            await mutate(`/tasks/${task.id}`, 'PUT', { status: 'completed' });
            setActionStatus(`Marked ${task.title} as completed.`);
        } catch (error) {
            setActionError(errorMessage(error));
        } finally {
            setCompleting(null);
        }
    }

    async function signOut() {
        if (signingOut) return;
        setSigningOut(true);
        setActionError('');
        try {
            await request('/logout', { token, method: 'POST' });
            endSession();
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) endSession();
            else setActionError(errorMessage(error));
        } finally {
            setSigningOut(false);
        }
    }

    function open(next: Overlay) {
        setActionError('');
        setActionStatus('');
        setOverlay(next);
    }

    const initials = user.name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase();
    const showNoTasks = !list.loading && visibleTasks?.length === 0;

    return (
        <div className="workspace">
            <aside className="sidebar">
                <Brand />
                <nav aria-label="Workspace">
                    <button className="sidebar-home" aria-current="page" onClick={() => changeFilters(noFilters)}>
                        <LayoutGrid size={19} aria-hidden="true" /> All tasks
                    </button>
                    {!!categories.data?.length && (
                        <div className="sidebar-categories">
                            <h2>Categories</h2>
                            {categories.data.map((category) => {
                                const tone = category.name.toLowerCase();
                                const Icon = categoryIcons[tone] ?? Tag;
                                return (
                                    <button
                                        key={category.id}
                                        aria-pressed={filters.category === String(category.id)}
                                        onClick={() => changeFilters({ ...filters, category: filters.category === String(category.id) ? '' : String(category.id) })}
                                    >
                                        <span className={`category-symbol ${tone}`} aria-hidden="true"><Icon size={13} /></span>
                                        {category.name}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </nav>
                <div className="sidebar-account">
                    <span className="avatar" aria-hidden="true">{initials}</span>
                    <span className="account-name">{user.name}</span>
                    <button className="icon-button sign-out" aria-label="Sign out" title="Sign out" onClick={signOut} disabled={signingOut}>
                        <LogOut size={19} aria-hidden="true" />
                    </button>
                </div>
            </aside>
            <main className="dashboard">
                <header className="toolbar">
                    <div className="search-field">
                        <Search size={19} aria-hidden="true" />
                        <label className="sr-only" htmlFor="task-search">Search tasks</label>
                        <input ref={search} id="task-search" type="search" placeholder="Search tasks…" value={filters.search} onChange={(event) => changeFilters({ ...filters, search: event.target.value }, true)} />
                        <kbd>Ctrl K</kbd>
                    </div>
                </header>
                <div className="dashboard-content">
                    <div className="page-heading">
                        <div>
                            <h1>Task Manager</h1>
                            <p>Organize your work and keep track of what’s due.</p>
                        </div>
                        <button className="button button-primary" onClick={() => open({ kind: 'create' })} disabled={!categoriesAvailable}>
                            <Plus size={19} aria-hidden="true" /> Create new task
                        </button>
                    </div>
                    <section className="summary-grid" aria-label="Task overview" aria-busy={allTasks.loading}>
                        {summary.map(({ value, label, icon: Icon, tone }) => (
                            <div key={tone} className={`summary-card ${tone}`}>
                                <span className="summary-icon"><Icon size={23} aria-hidden="true" /></span>
                                <div><strong>{allTasks.data ? counts[value] : '—'}</strong><span>{label}</span></div>
                            </div>
                        ))}
                    </section>
                    <div className="task-filters">
                        <div className="status-filters" role="group" aria-label="Filter by status">
                            <button aria-pressed={!filters.status} onClick={() => changeFilters({ ...filters, status: '' })}>All</button>
                            {statuses.map((status) => (
                                <button key={status} aria-pressed={filters.status === status} onClick={() => changeFilters({ ...filters, status })}>
                                    {statusLabels[status]}
                                </button>
                            ))}
                        </div>
                        <label className="category-filter">
                            <LayoutGrid size={16} aria-hidden="true" />
                            <span className="sr-only">Filter by category</span>
                            <select value={filters.category} onChange={(event) => changeFilters({ ...filters, category: event.target.value })} disabled={!categoriesAvailable}>
                                <option value="">All categories</option>
                                {filters.category && !categories.data?.some(({ id }) => String(id) === filters.category) && (
                                    <option value={filters.category}>Selected category</option>
                                )}
                                {categories.data?.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
                            </select>
                        </label>
                        {hasFilters && (
                            <button className="button button-secondary reset-filters" onClick={() => changeFilters(noFilters)}>
                                <RotateCcw size={15} aria-hidden="true" /> Clear filters
                            </button>
                        )}
                    </div>
                    <div className="task-feedback">
                        {categories.error && <ErrorNotice message={`Could not load categories. ${categories.error}`} retry={() => setCategoryRevision((current) => current + 1)} />}
                        {!categories.loading && !categories.error && !categoriesAvailable && (
                            <ErrorNotice message="No categories are available. Run the database seeder to create them." />
                        )}
                        {filterPath && allTasks.error && <ErrorNotice message={`Could not load task totals. ${allTasks.error}`} retry={refreshTasks} />}
                        {actionError && <ErrorNotice message={actionError} />}
                        <p className={actionStatus ? 'status-notice' : 'sr-only'} role="status">{actionStatus && <><Check size={16} aria-hidden="true" />{actionStatus}</>}</p>
                    </div>
                    <section className="task-list" aria-label="Task list" aria-busy={list.loading}>
                        {list.error ? (
                            <div className="list-error"><ErrorNotice message={list.error} retry={refreshTasks} /></div>
                        ) : showNoTasks ? (
                            <div className="empty-state">
                                <img src="/images/empty-clipboard.webp" alt="" width="440" height="440" />
                                <h2>{hasFilters ? 'No matching tasks' : 'No tasks yet'}</h2>
                                <p>{hasFilters ? 'Try a different search or clear your filters.' : 'Create your first task to get started.'}</p>
                                <button
                                    className="button button-primary"
                                    onClick={() => hasFilters ? changeFilters(noFilters) : open({ kind: 'create' })}
                                    disabled={!hasFilters && !categoriesAvailable}
                                >
                                    {hasFilters ? <RotateCcw size={16} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                                    {hasFilters ? 'Clear filters' : 'Create new task'}
                                </button>
                            </div>
                        ) : !visibleTasks?.length ? <LoadingGrid /> : (
                            <Suspense fallback={<LoadingGrid />}>
                                <TaskGrid tasks={visibleTasks} actions={{
                                    editingDisabled: !categoriesAvailable || list.loading,
                                    refreshing: list.loading,
                                    completing,
                                    edit: (task) => open({ kind: 'edit', task }),
                                    complete,
                                    remove: (task) => open({ kind: 'delete', task }),
                                }} />
                            </Suspense>
                        )}
                    </section>
                </div>
            </main>
            {overlay?.kind === 'delete' ? (
                <DeleteDialog task={overlay.task} close={() => setOverlay(undefined)} remove={() => remove(overlay.task)} />
            ) : overlay && (
                <TaskDialog task={overlay.kind === 'edit' ? overlay.task : undefined} categories={categories.data ?? []} close={() => setOverlay(undefined)} save={save} />
            )}
        </div>
    );
}
