import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { IMeioContato, leadAtualizar, leadCadastrar, LeadResponse } from '../../../services/leads.service';
import { formDoLead, formInicial, LeadForm, LIMITE_NOME, paraPayload, validarLead } from '../lead.form';

interface LeadModalProps {
    /** Nulo cadastra um lead novo */
    lead: LeadResponse | null;
    meios: IMeioContato[];
    onFechar: () => void;
    onSalvo: (lead: LeadResponse) => void;
}

export const LeadModal: React.FC<LeadModalProps> = ({ lead, meios, onFechar, onSalvo }) => {
    const [form, setForm] = useState<LeadForm>(lead ? formDoLead(lead) : formInicial());
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const alterar = (campo: keyof LeadForm) =>
        (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(atual => ({ ...atual, [campo]: e.target.value }));

    const salvar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarLead(form);
        if (invalido) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const payload = paraPayload(form);
            onSalvo(await (lead ? leadAtualizar(lead.id, payload) : leadCadastrar(payload)));
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo={lead ? `Editar lead — ${lead.nome}` : 'Novo lead'}
            larguraMaxima="560px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" form="form-lead" className="vital-btn vital-btn-primary" disabled={salvando}>
                        {salvando ? 'Salvando...' : 'Salvar lead'}
                    </button>
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <form id="form-lead" onSubmit={salvar} className="form-grid">
                <CampoTexto
                    label="Primeiro nome *"
                    largo
                    value={form.nome}
                    maxLength={LIMITE_NOME}
                    placeholder="Ex: Carla"
                    onChange={alterar('nome')}
                    autoFocus
                />
                <CampoTexto
                    label="E-mail"
                    type="email"
                    value={form.email}
                    placeholder="lead@email.com"
                    onChange={alterar('email')}
                />
                <CampoTexto
                    label="Celular / WhatsApp"
                    type="tel"
                    value={form.celular}
                    placeholder="(00) 00000-0000"
                    onChange={alterar('celular')}
                />
                <CampoSelect
                    label="Entrou em contato por *"
                    value={form.meioContatoId}
                    onChange={alterar('meioContatoId')}
                    opcoes={[{ value: '', label: 'Selecione...' }, ...meios.map(m => ({ value: m.id, label: m.nome }))]}
                />
                <CampoTexto
                    label="Último contato *"
                    type="date"
                    value={form.ultimoContatoEm}
                    onChange={alterar('ultimoContatoEm')}
                />
                <p className="cel-sub form-span-2">Informe o e-mail ou o celular. Um dos dois basta.</p>
            </form>
        </Modal>
    );
};
