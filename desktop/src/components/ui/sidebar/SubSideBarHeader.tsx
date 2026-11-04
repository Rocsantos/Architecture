interface SubSideBarHeaderProps {
    title: string;
    /** Quando true, o painel recolhe automaticamente após escolher uma opção */
    autoCollapse: boolean;
    onToggleAutoCollapse: () => void;
}

export default function SubSideBarHeader({ title, autoCollapse, onToggleAutoCollapse }: SubSideBarHeaderProps) {
    const pinned = !autoCollapse;
    const label = pinned
        ? 'Painel fixado — clique para recolher automaticamente ao escolher uma opção'
        : 'Recolhimento automático ativo — clique para manter o painel fixado';

    return (
        <div
            className="sub-sidebar-header"
            style={{ padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
        >
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{title}</h3>
            <button
                type="button"
                className={`sub-sidebar-pin-btn ${pinned ? 'sub-sidebar-pin-btn--active' : ''}`}
                onClick={onToggleAutoCollapse}
                title={label}
                aria-label={label}
                aria-pressed={pinned}
            >
                <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill={pinned ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <line x1="12" y1="17" x2="12" y2="22"></line>
                    <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path>
                </svg>
            </button>
        </div>
    );
}
