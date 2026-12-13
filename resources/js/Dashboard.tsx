import { BriefcaseBusiness, Check, CircleCheck, Clock3, Flame, Heart, LayoutGrid, ListTodo, LogOut, Play, Plus, RotateCcw, Search, ShoppingBasket, Tag, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, errorMessage, request, statusLabels, statuses, type Category, type Task, type TaskInput, type TaskStatus, type User } from './api';
import { DeleteDialog, TaskDialog } from './TaskDialogs';
import { Brand, categoryTone, ErrorNotice, iconButton, notice, primaryButton, secondaryButton, statusTone } from './ui';
import { useApiData } from './useApiData';

const TaskGrid = lazy(() => import('./TaskGrid'));
type Filters = { status: '' | TaskStatus; category: string; search: string };
type Overlay = { kind: 'create' } | { kind: 'edit' | 'delete'; task: Task };
const categoryIcons: Record<string, LucideIcon> = { work: BriefcaseBusiness, personal: Heart, urgent: Flame, errands: ShoppingBasket };
const sidebarLink = 'flex min-h-11 w-full items-center gap-3 rounded-control border border-solid px-3 py-2 text-left text-[.9rem] focus-visible:outline-rail-focus';
const filterControl = 'min-h-[42px] rounded-control border border-solid border-line bg-paper text-[.84rem] font-[750]';
const statusFilter = `${filterControl} px-3 py-2 hover:bg-pale aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-paper aria-pressed:hover:bg-primary max-[531px]:min-h-11 max-[531px]:px-2`;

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
        <div className="pt-0.5" role="status">
            <span className="sr-only">Loading tasks…</span>
            {Array.from({ length: 6 }, (_, index) => (
                <div
                    key={index}
                    className="grid min-h-[51px] grid-cols-[1.1fr_1.5fr_1fr] items-center gap-x-[12%] border-0 border-b border-solid border-line px-5 first-of-type:min-h-[45px] first-of-type:bg-table-head"
                    aria-hidden="true"
                >
                    {Array.from({ length: 3 }, (_, cell) => (
                        <span key={cell} className="h-2.5 rounded-sm bg-pale" />
                    ))}
                </div>
            ))}
        </div>
    );
}

const summary = [
    { value: '', label: 'Total tasks', icon: ListTodo },
    { value: 'pending', label: 'Pending', icon: Clock3 },
    { value: 'in_progress', label: 'In progress', icon: Play },
    { value: 'completed', label: 'Completed', icon: CircleCheck },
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
        <div className="mx-auto grid min-h-svh max-w-[1520px] grid-cols-[223px_minmax(0,1fr)] gap-5 p-4
            max-[1061px]:grid-cols-[180px_minmax(0,1fr)] max-[1061px]:gap-3
            max-[761px]:min-h-0 max-[761px]:grid-cols-1 max-[761px]:gap-2 max-[761px]:p-2">
            <aside className="sidebar-decoration sticky top-4 isolate flex min-h-[calc(100svh_-_32px)] min-w-0 flex-col self-start overflow-clip rounded-panel
                bg-[linear-gradient(165deg,var(--color-rail)_25%,var(--color-rail-bottom))] px-4 pt-6 pb-4 text-paper shadow-[0_7px_20px_var(--color-shadow)]
                max-[1061px]:px-3 max-[761px]:static max-[761px]:min-h-0 max-[761px]:flex-row max-[761px]:items-center max-[761px]:justify-between
                max-[761px]:gap-1 max-[761px]:py-2 max-[761px]:pr-2 max-[761px]:pl-3">
                <Brand className="mb-8 ml-2 max-[1061px]:ml-0.5 max-[761px]:m-0" />
                <nav aria-label="Workspace" className="mb-6 grid gap-7 max-[761px]:hidden">
                    <button className={`${sidebarLink} border-rail-curve bg-rail-panel font-[750] text-paper`} aria-current="page" onClick={() => changeFilters(noFilters)}>
                        <LayoutGrid size={19} aria-hidden="true" /> All tasks
                    </button>
                    {!!categories.data?.length && (
                        <div>
                            <h2 className="mb-2 ml-3 text-[.78rem] font-bold text-rail-muted">Categories</h2>
                            {categories.data.map((category) => {
                                const tone = category.name.toLowerCase();
                                const Icon = categoryIcons[tone] ?? Tag;
                                return (
                                    <button
                                        key={category.id}
                                        className={`${sidebarLink} border-transparent bg-transparent font-[650] text-rail-text hover:bg-rail-panel hover:text-paper aria-pressed:bg-rail-panel aria-pressed:text-paper`}
                                        aria-pressed={filters.category === String(category.id)}
                                        onClick={() => changeFilters({ ...filters, category: filters.category === String(category.id) ? '' : String(category.id) })}
                                    >
                                        <span
                                            className={`grid size-[23px] place-items-center rounded-[7px] ${categoryTone(tone) ?? 'bg-rail-panel text-rail-text'}`}
                                            aria-hidden="true"
                                        >
                                            <Icon size={13} />
                                        </span>
                                        {category.name}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </nav>
                <div className="mt-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-control border border-solid border-rail-panel bg-rail py-2 pr-1 pl-2 max-[761px]:m-0 max-[761px]:py-0">
                    <span className="grid size-[35px] place-items-center rounded-full bg-sky text-[.76rem] font-extrabold text-rail" aria-hidden="true">{initials}</span>
                    <span className="overflow-clip text-[.87rem] font-[750] text-ellipsis whitespace-nowrap max-[391px]:hidden">{user.name}</span>
                    <button className={`${iconButton} bg-transparent text-rail-text hover:enabled:bg-rail-panel focus-visible:outline-rail-focus`} aria-label="Sign out" title="Sign out" onClick={signOut} disabled={signingOut}>
                        <LogOut size={19} aria-hidden="true" />
                    </button>
                </div>
            </aside>
            <main className="min-h-[calc(100svh_-_32px)] min-w-0 rounded-panel border border-solid border-line bg-workspace pb-6 max-[761px]:min-h-[calc(100svh_-_90px)]">
                <header className="flex min-h-[66px] items-center rounded-t-panel border-0 border-b border-solid border-line bg-paper/58 px-5 py-3
                    max-[1061px]:px-4 max-[761px]:min-h-0 max-[761px]:px-3 max-[761px]:py-2">
                    <div className="flex w-[min(100%,385px)] items-center gap-3 rounded-control border border-solid border-line bg-canvas px-3 text-muted
                        focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-focus">
                        <Search size={19} aria-hidden="true" />
                        <label className="sr-only" htmlFor="task-search">Search tasks</label>
                        <input className="min-h-[42px] w-full min-w-0 border-0 bg-transparent p-0 text-ink outline-none placeholder:text-muted" ref={search} id="task-search" type="search" placeholder="Search tasks…" value={filters.search} onChange={(event) => changeFilters({ ...filters, search: event.target.value }, true)} />
                        <kbd className="flex-none rounded-[5px] border border-solid border-line px-2 py-0.5 font-body text-[.73rem] max-[391px]:hidden">Ctrl K</kbd>
                    </div>
                </header>
                <div className="px-5 pt-6 max-[1061px]:px-4 max-[761px]:px-3 max-[761px]:pt-4">
                    <div className="mb-5 flex items-center justify-between gap-4 max-[761px]:mb-3
                        max-[531px]:flex-col max-[531px]:items-stretch max-[531px]:gap-2">
                        <div>
                            <h1 className="text-[2.04rem] font-[850] tracking-[-.055em] max-[761px]:text-[1.7rem]">Task Manager</h1>
                            <p className="mt-1 text-muted max-[761px]:text-[.87rem]">Organize your work and keep track of what’s due.</p>
                        </div>
                        <button className={`${primaryButton} shadow-[0_5px_14px_var(--color-modal-shadow)] max-[531px]:self-start`} onClick={() => open({ kind: 'create' })} disabled={!categoriesAvailable}>
                            <Plus size={19} aria-hidden="true" /> Create new task
                        </button>
                    </div>
                    <section className="mb-6 grid grid-cols-4 gap-4 max-[1061px]:gap-2 max-[761px]:mb-4 max-[531px]:grid-cols-2" aria-label="Task overview" aria-busy={allTasks.loading}>
                        {summary.map(({ value, label, icon: Icon }) => (
                            <div
                                key={value}
                                className="flex min-h-[84px] min-w-0 items-center gap-3 rounded-panel border border-solid border-line bg-paper px-4 py-3
                                    shadow-[0_3px_12px_var(--color-shadow)] max-[1061px]:gap-2 max-[1061px]:px-2 max-[761px]:min-h-[68px]"
                            >
                                <span className={`grid size-[43px] flex-none place-items-center rounded-[11px] max-[1061px]:size-[37px] ${statusTone[value || 'in_progress']}`}>
                                    <Icon className="max-[1061px]:size-[19px]" size={23} aria-hidden="true" />
                                </span>
                                <div>
                                    <strong className="block text-[1.48rem] leading-[1.07] font-[850] tabular-nums">{allTasks.data ? counts[value] : '—'}</strong>
                                    <span className="mt-1 block text-[.83rem] text-muted">{label}</span>
                                </div>
                            </div>
                        ))}
                    </section>
                    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 max-[531px]:gap-x-2">
                        <div className="flex flex-wrap gap-2 max-[531px]:w-full" role="group" aria-label="Filter by status">
                            <button className={statusFilter} aria-pressed={!filters.status} onClick={() => changeFilters({ ...filters, status: '' })}>All</button>
                            {statuses.map((status) => (
                                <button key={status} className={statusFilter} aria-pressed={filters.status === status} onClick={() => changeFilters({ ...filters, status })}>
                                    {statusLabels[status]}
                                </button>
                            ))}
                        </div>
                        <label className={`${filterControl} inline-flex items-center gap-0.5 px-2`}>
                            <LayoutGrid size={16} aria-hidden="true" />
                            <span className="sr-only">Filter by category</span>
                            <select className="min-h-10 min-w-0 border-0 bg-transparent px-1" value={filters.category} onChange={(event) => changeFilters({ ...filters, category: event.target.value })} disabled={!categoriesAvailable}>
                                <option value="">All categories</option>
                                {filters.category && !categories.data?.some(({ id }) => String(id) === filters.category) && (
                                    <option value={filters.category}>Selected category</option>
                                )}
                                {categories.data?.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
                            </select>
                        </label>
                        {hasFilters && (
                            <button className={`${secondaryButton} ml-auto min-h-[42px]!`} onClick={() => changeFilters(noFilters)}>
                                <RotateCcw size={15} aria-hidden="true" /> Clear filters
                            </button>
                        )}
                    </div>
                    <div className="grid gap-2 [&>*:not(.sr-only)]:mb-3 [&>*:not(.sr-only)]:wrap-anywhere">
                        {categories.error && <ErrorNotice message={`Could not load categories. ${categories.error}`} retry={() => setCategoryRevision((current) => current + 1)} />}
                        {!categories.loading && !categories.error && !categoriesAvailable && (
                            <ErrorNotice message="No categories are available. Run the database seeder to create them." />
                        )}
                        {filterPath && allTasks.error && <ErrorNotice message={`Could not load task totals. ${allTasks.error}`} retry={refreshTasks} />}
                        {actionError && <ErrorNotice message={actionError} />}
                        <p className={actionStatus ? `${notice} bg-complete-bg text-complete` : 'sr-only'} role="status">{actionStatus && <><Check size={16} aria-hidden="true" />{actionStatus}</>}</p>
                    </div>
                    <section className="task-list min-w-0 overflow-clip rounded-panel border border-solid border-line bg-paper shadow-[0_3px_15px_var(--color-shadow)]" aria-label="Task list" aria-busy={list.loading}>
                        {list.error ? (
                            <div className="p-6"><ErrorNotice message={list.error} retry={refreshTasks} /></div>
                        ) : showNoTasks ? (
                            <div className="flex min-h-[355px] flex-col items-center justify-center bg-empty-state px-5 pt-5 pb-7 text-center
                                max-[531px]:min-h-[276px] max-[531px]:px-3 max-[531px]:pt-3 max-[531px]:pb-4">
                                <img className="block h-auto w-[min(215px,76%)] max-[531px]:w-[min(155px,70%)]" src="/images/empty-clipboard.webp" alt="" width="440" height="440" />
                                <h2 className="text-[1.34rem] tracking-[-.045em]">{hasFilters ? 'No matching tasks' : 'No tasks yet'}</h2>
                                <p className="mt-2 mb-4 text-[.9rem] text-muted">{hasFilters ? 'Try a different search or clear your filters.' : 'Create your first task to get started.'}</p>
                                <button
                                    className={primaryButton}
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
