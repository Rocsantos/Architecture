import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { caminhoDaRota } from './paths';

/**
 * Navegação por chave de rota (`navegar('listar-cliente')`) sobre o React Router.
 * Mantém compatível a prop `onNavigate(view)` usada pelas páginas e sidebars.
 */
export function useAppNavigation() {
    const navigate = useNavigate();

    const navegar = useCallback((destino: string) => {
        navigate(caminhoDaRota(destino));
    }, [navigate]);

    return { navegar };
}
