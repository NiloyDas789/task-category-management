import {
    CellStyleModule,
    ClientSideRowModelModule,
    ModuleRegistry,
    PaginationModule,
    RenderApiModule,
    themeQuartz,
    type ColDef,
    type SuppressKeyboardEventParams,
} from 'ag-grid-community';
import { AgGridReact, type CustomCellRendererProps } from 'ag-grid-react';
import { CalendarDays, Check, Pencil, Trash2 } from 'lucide-react';
import { createContext, useContext, useMemo } from 'react';
import { statusLabels, type Category, type Task } from './api';
import { categoryTone, controlClass, statusTone } from './ui';

ModuleRegistry.registerModules([CellStyleModule, ClientSideRowModelModule, PaginationModule, RenderApiModule]);

const gridTheme = themeQuartz.withParams({
    fontFamily: 'var(--font-body)',
    fontSize: 14,
    foregroundColor: 'var(--color-ink)',
    backgroundColor: 'var(--color-paper)',
    headerBackgroundColor: 'var(--color-table-head)',
    headerTextColor: 'var(--color-ink)',
    headerFontWeight: 700,
    borderColor: 'var(--color-line)',
    rowHoverColor: 'var(--color-paper-hover)',
    accentColor: 'var(--color-primary)',
    wrapperBorder: false,
    wrapperBorderRadius: 0,
    cellHorizontalPadding: 16,
});

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

const badge = 'inline-block rounded-full px-2 py-1 text-[.76rem] leading-[1.45] font-[750]';
const rowButton = `${controlClass} min-h-[35px] w-8 rounded-[7px] border-transparent p-0 hover:enabled:shadow-[inset_0_0_0_1px_currentColor] max-[761px]:min-h-11 max-[761px]:min-w-11`;

export function CategoryBadge({ category }: { category: Category }) {
    return <span className={`${badge} ${categoryTone(category.name) ?? 'bg-canvas text-muted'}`}>{category.name}</span>;
}

function DueDate({ value }: CustomCellRendererProps<Task, string | null>) {
    return value ? (
        <span className="inline-flex items-center gap-2"><CalendarDays className="text-muted" size={15} aria-hidden="true" />{dateFormat.format(new Date(value))}</span>
    ) : <span className="text-muted">Not set</span>;
}

type GridActions = {
    editingDisabled: boolean;
    refreshing: boolean;
    completing: number | null;
    edit: (task: Task) => void;
    complete: (task: Task) => void;
    remove: (task: Task) => void;
};
const ActionsContext = createContext<GridActions | null>(null);

function RowActions({ data }: CustomCellRendererProps<Task>) {
    const actions = useContext(ActionsContext);
    if (!data || !actions) return null;

    return (
        <div className="inline-flex h-full items-center gap-1">
            <button className={`${rowButton} ${statusTone.in_progress}`} disabled={actions.editingDisabled || actions.completing === data.id} title="Edit task" aria-label={`Edit ${data.title}`} onClick={() => actions.edit(data)}>
                <Pencil size={15} aria-hidden="true" />
            </button>
            <button className={`${rowButton} ${statusTone.completed}`} disabled={actions.refreshing || actions.completing !== null || data.status === 'completed'} title={data.status === 'completed' ? 'Already completed' : 'Mark completed'} aria-label={`Complete ${data.title}`} onClick={() => actions.complete(data)}>
                <Check size={17} aria-hidden="true" />
            </button>
            <button className={`${rowButton} bg-error-bg text-error`} disabled={actions.refreshing || actions.completing === data.id} title="Delete task" aria-label={`Delete ${data.title}`} onClick={() => actions.remove(data)}>
                <Trash2 size={15} aria-hidden="true" />
            </button>
        </div>
    );
}

function handleActionKeys({ event }: SuppressKeyboardEventParams<Task>): boolean {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return false;
    if ((event.key === 'Enter' || event.key === ' ') && target instanceof HTMLButtonElement) return true;
    if (event.key !== 'Tab') return false;

    const cell = target.closest('[role="gridcell"]');
    const buttons = Array.from(cell?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    const index = buttons.findIndex((button) => button === target);
    const next = index < 0 ? (event.shiftKey ? buttons.at(-1) : buttons[0]) : buttons[index + (event.shiftKey ? -1 : 1)];

    if (!next) return false;
    event.preventDefault();
    next.focus();
    return true;
}

const columns: ColDef<Task>[] = [
    { field: 'title', headerName: 'Task', minWidth: 170, flex: 1.25, cellClass: 'font-[750]' },
    {
        field: 'description',
        minWidth: 165,
        flex: 1.55,
        valueFormatter: ({ value }) => value ?? '',
    },
    {
        field: 'category.name',
        headerName: 'Category',
        minWidth: 122,
        flex: 0.8,
        cellRenderer: ({ data }: CustomCellRendererProps<Task>) => data && <CategoryBadge category={data.category} />,
    },
    { field: 'due_date', headerName: 'Due date', minWidth: 142, flex: 0.85, cellRenderer: DueDate },
    {
        field: 'status',
        minWidth: 143,
        flex: 0.85,
        cellRenderer: ({ data }: CustomCellRendererProps<Task>) => data && <span className={`${badge} ${statusTone[data.status]}`}>{statusLabels[data.status]}</span>,
    },
    {
        colId: 'actions',
        headerName: 'Actions',
        width: 160,
        resizable: false,
        sortable: false,
        cellClass: 'actions-cell',
        cellRenderer: RowActions,
        suppressKeyboardEvent: handleActionKeys,
    },
];

export default function TaskGrid({ tasks, actions }: { tasks: Task[]; actions: GridActions }) {
    const defaultColDef = useMemo<ColDef<Task>>(() => ({ suppressMovable: true, resizable: false }), []);

    return (
        <ActionsContext.Provider value={actions}>
            <AgGridReact<Task>
                theme={gridTheme}
                columnDefs={columns}
                defaultColDef={defaultColDef}
                rowData={tasks}
                getRowId={({ data }) => String(data.id)}
                onGridReady={({ api }) => api.setGridAriaProperty('label', 'Tasks')}
                headerHeight={45}
                rowHeight={51}
                animateRows={false}
                pagination
                paginationPageSize={10}
                paginationPageSizeSelector={[10, 20, 50]}
                domLayout="autoHeight"
                suppressColumnVirtualisation
            />
        </ActionsContext.Provider>
    );
}
