import { useEffect, useState } from 'react';
import { ApiError, errorMessage, request, type ResponseData } from './api';

type QueryState<T> = {
    path: string;
    revision: number;
    data?: T;
    error?: string;
};

export function useApiData<T>(path: string | null, token: string, revision: number, expireSession: () => void) {
    const [state, setState] = useState<QueryState<T>>();

    useEffect(() => {
        if (!path) return;
        const controller = new AbortController();

        request<ResponseData<T>>(path, { token, signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setState({ path, revision, data });
            })
            .catch((cause: unknown) => {
                if (controller.signal.aborted) return;
                if (cause instanceof ApiError && cause.status === 401) {
                    expireSession();
                    return;
                }

                setState({ path, revision, error: errorMessage(cause) });
            });

        return () => controller.abort();
    }, [path, token, revision, expireSession]);

    const current = state?.path === path ? state : undefined;
    return {
        data: current?.data,
        error: current?.revision === revision ? current?.error : undefined,
        loading: path !== null && current?.revision !== revision,
    };
}
