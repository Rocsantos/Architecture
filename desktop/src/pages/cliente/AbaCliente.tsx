import ListarCliente from './ListarCliente';

interface AbaClienteProps {
    onNavigate?: (view: string) => void;
}

export default function AbaCliente({ onNavigate }: AbaClienteProps) {
    return <ListarCliente onNavigate={onNavigate} />;
}
