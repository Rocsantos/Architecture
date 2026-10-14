export const API_BASE_URL = import.meta.env.BACKEND_URL || 'http://localhost:3001';

export class ApiError extends Error {
    constructor(
        public statusCode: number,
        message: string,
        public details?: any
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

export async function checkApiHealth(): Promise<boolean> {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);

        const response = await fetch(`${API_BASE_URL}/`, {
            method: 'GET',
            signal: controller.signal,
        });
        clearTimeout(timeoutId);
        return response.ok;
    } catch {
        return false;
    }
}

interface RequestOptions extends RequestInit {
    token?: string | null;
}

export async function request<T = any>(
    endpoint: string,
    options: RequestOptions = {}
): Promise<T> {
    const { token, headers = {}, ...rest } = options;

    const fullUrl = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    const defaultHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
    };

    if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(fullUrl, {
            ...rest,
            headers: {
                ...defaultHeaders,
                ...(headers as Record<string, string>),
            },
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        let data: any = null;
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            data = await response.json().catch(() => null);
        } else {
            data = await response.text().catch(() => null);
        }

        if (!response.ok) {
            const message =
                (data && typeof data === 'object' && (data.message || data.error)) ||
                `Erro ${response.status}: ${response.statusText}`;

            const formattedMessage = Array.isArray(message)
                ? message.join(', ')
                : message;

            throw new ApiError(response.status, formattedMessage, data);
        }

        return data as T;
    } catch (err: any) {
        if (err instanceof ApiError) {
            throw err;
        }

        if (err.name === 'AbortError') {
            throw new ApiError(
                0,
                'Tempo de resposta esgotado ao conectar ao backend.'
            );
        }

        // Falha de rede ou backend indisponível
        throw new ApiError(
            0,
            'Não foi possível conectar ao servidor backend (arch-backend). Verifique se o serviço está ativo na porta 3001.'
        );
    }
}
