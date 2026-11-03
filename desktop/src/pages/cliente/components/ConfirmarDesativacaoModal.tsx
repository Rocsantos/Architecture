import React from 'react';
import { ConfirmacaoModal } from '../../../components/ui/ConfirmacaoModal';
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
    <ConfirmacaoModal
        titulo="Confirmar Desativação do Cliente"
        rotuloConfirmar="Sim, Desativar"
        rotuloProcessando="Desativando..."
        processando={desativando}
        onConfirmar={onConfirmar}
        onCancelar={onCancelar}
    >
        Tem certeza que deseja desativar o cliente <strong>{nomeExibicaoCliente(cliente)}</strong>?
        Esta ação marca o cliente como inativo no banco de dados relacional.
    </ConfirmacaoModal>
);
