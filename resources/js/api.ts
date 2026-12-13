export const statuses = ['pending', 'in_progress', 'completed'] as const;
export type TaskStatus = typeof statuses[number];

export const statusLabels: Record<TaskStatus, string> = {
    pending: 'Pending',
    in_progress: 'In progress',
    completed: 'Completed',
};

export interface Category {
    id: number;
    name: string;
}

export interface User {
    id: number;
    name: string;
    email: string;
}

export interface TaskInput {
    title: string;
    description: string | null;
    category_id: number;
    due_date: string | null;
    status: TaskStatus;
}

export interface Task extends TaskInput {
    id: number;
    category: Category;
    created_at: string;
    updated_at: string;
}

export type ResponseData<T> = { data: T };
export type Credentials = { user: User; token: string };
export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly errors: FieldErrors = {},
    ) {
        super(message);
    }
}

export async function request<T>(
    path: string,
    { method = 'GET', body, token, signal }: {
        method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
        body?: object;
        token?: string;
        signal?: AbortSignal;
    } = {},
): Promise<T> {
    const response = await fetch(`/api${path}`, {
        method,
        signal,
        headers: {
            Accept: 'application/json',
            ...(body && { 'Content-Type': 'application/json' }),
            ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload) {
        const message = response.status >= 500 || !payload
            ? 'The server could not complete the request. Try again.'
            : payload.message ?? 'The request could not be completed.';
        throw new ApiError(message, response.status, payload?.errors);
    }

    return payload as T;
}

export function errorMessage(error: unknown): string {
    return error instanceof ApiError
        ? error.message
        : 'Could not reach the server. Check your connection and try again.';
}
