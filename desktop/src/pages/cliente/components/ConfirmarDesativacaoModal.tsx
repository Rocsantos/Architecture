import React from 'react';
import { Modal } from '../../../components/ui/Modal';
import type { ClienteResponse } from '../../../services/clientes.service';
import { nomeExibicaoCliente } from './ClienteTabela';

interface ConfirmarDesativacaoModalProps {
    cliente: ClienteResponse;
    desativando: boolean;
    onConfirmar: () => void;
    onCancelar: () => void;
}

export const ConfirmarDesativacaoModal: React.FC<ConfirmarDesativacaoModalProps> = ({
    cliente, desativando, onConfirmar, onCancelar,
}) => (
    <Modal
        titulo="Confirmar Desativação do Cliente"
        larguraMaxima="480px"
        onFechar={onCancelar}
        bloqueado={desativando}
        acoes={
            <>
                <button type="button" className="vital-btn vital-btn-ghost" onClick={onCancelar} disabled={desativando}>
                    Cancelar
                </button>
                <button
                    type="button"
                    className="vital-btn vital-btn-danger"
                    style={{ minWidth: '120px' }}
                    onClick={onConfirmar}
                    disabled={desativando}
                >
                    {desativando ? 'Desativando...' : 'Sim, Desativar'}
                </button>
            </>
        }
    >
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.5, margin: 0 }}>
            Tem certeza que deseja desativar o cliente <strong>{nomeExibicaoCliente(cliente)}</strong>?
            Esta ação marca o cliente como inativo no banco de dados relacional.
        </p>
    </Modal>
);
