import { useEffect, useState } from 'react';
import { getCurrentWindow, type Window } from '@tauri-apps/api/window';

/**
 * Janela nativa do Tauri, ou null quando o app roda em um navegador comum
 * (sem window.__TAURI_INTERNALS__), onde getCurrentWindow() lança erro.
 */
function obterJanelaTauri(): Window | null {
    try {
        return getCurrentWindow();
    } catch {
        return null;
    }
}

const janela = obterJanelaTauri();

/**
 * Barra de título customizada (a nativa está desativada em tauri.conf.json → "decorations": false).
 * Usa a cor de fundo da aplicação; a área com data-tauri-drag-region arrasta a janela
 * e o duplo clique alterna maximizar/restaurar.
 * No navegador não é renderizada, pois a janela pertence ao próprio browser.
 */
export function TitleBar() {
    const [maximizada, setMaximizada] = useState(false);

    useEffect(() => {
        if (!janela) return;
        let ativo = true;
        let desinscrever: (() => void) | undefined;

        const atualizar = () => janela.isMaximized().then(m => ativo && setMaximizada(m)).catch(() => { });
        atualizar();
        janela
            .onResized(atualizar)
            .then(fn => (ativo ? (desinscrever = fn) : fn()))
            .catch(() => { });

        return () => {
            ativo = false;
            desinscrever?.();
        };
    }, []);

    if (!janela) return null;

    return (
        <div className="vital-titlebar" data-tauri-drag-region>
            <div className="vital-titlebar-acoes">
                <button type="button" className="vital-titlebar-btn" onClick={() => janela.minimize()} title="Minimizar" aria-label="Minimizar">
                    <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5h10" stroke="currentColor" strokeWidth="1" /></svg>
                </button>
                <button
                    type="button"
                    className="vital-titlebar-btn"
                    onClick={() => janela.toggleMaximize()}
                    title={maximizada ? 'Restaurar' : 'Maximizar'}
                    aria-label={maximizada ? 'Restaurar' : 'Maximizar'}
                >
                    {maximizada ? (
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1">
                            <rect x="0.5" y="2.5" width="7" height="7" />
                            <path d="M2.5 2.5V0.5h7v7h-2" />
                        </svg>
                    ) : (
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1">
                            <rect x="0.5" y="0.5" width="9" height="9" />
                        </svg>
                    )}
                </button>
                <button type="button" className="vital-titlebar-btn vital-titlebar-btn-fechar" onClick={() => janela.close()} title="Fechar" aria-label="Fechar">
                    <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1"><path d="M0 0l10 10M10 0L0 10" /></svg>
                </button>
            </div>
        </div>
    );
}

export default TitleBar;
