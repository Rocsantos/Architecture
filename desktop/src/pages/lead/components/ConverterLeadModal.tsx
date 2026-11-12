import React from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Modal } from '../../../components/ui/Modal';
import type { ClienteResponse } from '../../../services/clientes.service';
import type { LeadResponse } from '../../../services/leads.service';
import { FormularioCliente } from '../../cliente/components/FormularioCliente';
import { useClienteForm } from '../../cliente/hooks/useClienteForm';

interface ConverterLeadModalProps {
    lead: LeadResponse;
    onFechar: () => void;
    onConvertido: (cliente: ClienteResponse, avisos: string[]) => void;
}

/**
 * Converte o lead em cliente com o mesmo formulário da tela de clientes (ADR 010).
 * Nome, e-mail e celular do lead já vêm preenchidos; o backend liga o lead ao cliente criado.
 */
export const ConverterLeadModal: React.FC<ConverterLeadModalProps> = ({ lead, onFechar, onConvertido }) => {
    const controle = useClienteForm({
        inicial: { nome: lead.nome, email: lead.email ?? '', celular: lead.celular ?? '' },
        leadId: lead.id,
        onSalvo: onConvertido,
    });
    const { status, fecharStatus, salvando } = controle;

    return (
        <Modal titulo={`Converter lead em cliente — ${lead.nome}`} larguraMaxima="1050px" onFechar={onFechar} bloqueado={salvando}>
            <p className="cel-sub converter-lead-dica">
                Complete os dados obrigatórios do cliente. O nome do lead é só o primeiro nome: informe o nome completo.
            </p>
            {status && <Alert type={status.type} onClose={fecharStatus}>{status.message}</Alert>}
            <FormularioCliente
                controle={controle}
                rotuloSalvar="✓ Converter em Cliente"
                acaoSecundaria={{ rotulo: 'Cancelar', onClick: onFechar }}
            />
        </Modal>
    );
};
