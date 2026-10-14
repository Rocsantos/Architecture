import React from 'react';
import { useTheme, type ThemeChoice } from '../../services/theme.context';

export const ThemeToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
    const { theme, resolvedTheme, setTheme } = useTheme();

    const options: { value: ThemeChoice; label: string; icon: React.ReactNode }[] = [
        {
            value: 'system',
            label: 'Sistema',
            icon: (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                    <line x1="8" y1="21" x2="16" y2="21"></line>
                    <line x1="12" y1="17" x2="12" y2="21"></line>
                </svg>
            ),
        },
        {
            value: 'light',
            label: 'Claro',
            icon: (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="5"></circle>
                    <line x1="12" y1="1" x2="12" y2="3"></line>
                    <line x1="12" y1="21" x2="12" y2="23"></line>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                    <line x1="1" y1="12" x2="3" y2="12"></line>
                    <line x1="21" y1="12" x2="23" y2="12"></line>
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                </svg>
            ),
        },
        {
            value: 'dark',
            label: 'Escuro',
            icon: (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                </svg>
            ),
        },
    ];

    if (compact) {
        // Alternador rápido de 1 clique em modo compacto
        const nextTheme: ThemeChoice =
            theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';

        return (
            <button
                type="button"
                className="theme-toggle-compact"
                onClick={() => setTheme(nextTheme)}
                title={`Tema atual: ${theme} (Efetivo: ${resolvedTheme}). Clique para alternar.`}
                aria-label="Alternar tema"
            >
                {resolvedTheme === 'dark' ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                    </svg>
                ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="5"></circle>
                        <line x1="12" y1="1" x2="12" y2="3"></line>
                        <line x1="12" y1="21" x2="12" y2="23"></line>
                        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                        <line x1="1" y1="12" x2="3" y2="12"></line>
                        <line x1="21" y1="12" x2="23" y2="12"></line>
                    </svg>
                )}
                <span>{theme === 'system' ? 'Auto' : theme === 'dark' ? 'Escuro' : 'Claro'}</span>
            </button>
        );
    }

    return (
        <div className="theme-toggle-group" role="radiogroup" aria-label="Seleção de Tema">
            {options.map((opt) => {
                const isActive = theme === opt.value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        className={`theme-toggle-btn ${isActive ? 'active' : ''}`}
                        onClick={() => setTheme(opt.value)}
                        title={`Tema ${opt.label}`}
                    >
                        {opt.icon}
                        <span>{opt.label}</span>
                    </button>
                );
            })}
        </div>
    );
};
