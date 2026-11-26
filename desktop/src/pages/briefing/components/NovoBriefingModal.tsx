import React, { useEffect, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { briefingCadastrar, BriefingResponse } from '../../../services/briefings.service';
import { leadBuscarTodos, type LeadResponse } from '../../../services/leads.service';
import { modeloBriefingBuscarTodos, type ModeloBriefingResumo } from '../../../services/modelosBriefing.service';
import { hojeInputDate } from '../../../utils/formatters';
import type { ClienteSelecionado } from '../../ordemServico/clienteSelecionado';
import { SeletorCliente } from '../../ordemServico/components/SeletorCliente';

interface NovoBriefingModalProps {
    onFechar: () => void;
    onCriado: (briefing: BriefingResponse) => void;
}

/** Modelos e leads são poucos: a modal carrega até este limite */
const LIMITE = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Novo briefing (ADR 016): modelo, cliente ou lead, título e data. Os campos vêm do modelo */
export const NovoBriefingModal: React.FC<NovoBriefingModalProps> = ({ onFechar, onCriado }) => {
    const [modelos, setModelos] = useState<ModeloBriefingResumo[]>([]);
    const [leads, setLeads] = useState<LeadResponse[]>([]);
    const [modeloId, setModeloId] = useState('');
    const [para, setPara] = useState<'cliente' | 'lead'>('cliente');
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [leadId, setLeadId] = useState('');
    const [titulo, setTitulo] = useState('');
    const [data, setData] = useState(hojeInputDate());
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    useEffect(() => {
        modeloBriefingBuscarTodos(1, LIMITE).then(({ modelos: lista }) => {
            setModelos(lista);
            if (lista.length === 1) setModeloId(String(lista[0].id));
        }).catch(err => setErro(mensagemDe(err)));
        // Só os leads que ainda não viraram cliente
        leadBuscarTodos(1, LIMITE).then(({ leads: lista }) => setLeads(lista.filter(l => !l.clienteId))).catch(() => setLeads([]));
    }, []);

    const criar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        if (!modeloId) return setErro('Escolha o modelo do briefing.');
        if (para === 'cliente' && !cliente) return setErro('Escolha o cliente.');
        if (para === 'lead' && !leadId) return setErro('Escolha o lead.');
        if (!titulo.trim()) return setErro('Informe o título do briefing.');
        setSalvando(true);
        setErro(null);
        try {
            onCriado(await briefingCadastrar({
                modeloBriefingId: Number(modeloId),
                clienteId: para === 'cliente' ? cliente?.id ?? null : null,
                leadId: para === 'lead' ? Number(leadId) : null,
                titulo: titulo.trim(),
                data,
            }));
        } catch (err) {
            setErro(mensagemDe(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo="Novo briefing"
            larguraMaxima="760px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" form="form-novo-briefing" className="vital-btn vital-btn-primary" disabled={salvando}>
                        {salvando ? 'Criando...' : 'Criar e preencher'}
                    </button>
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <form id="form-novo-briefing" onSubmit={criar} className="form-grid">
                <CampoSelect
                    label="Modelo *"
                    largo
                    value={modeloId}
                    onChange={e => {
                        setModeloId(e.target.value);
                        const modelo = modelos.find(m => String(m.id) === e.target.value);
                        if (modelo && !titulo.trim()) setTitulo(modelo.titulo.slice(0, 100));
                    }}
                    opcoes={[
                        { value: '', label: modelos.length ? 'Selecione...' : 'Nenhum modelo cadastrado' },
                        ...modelos.map(m => ({ value: m.id, label: `${m.titulo}${m.tipoServico ? ` — ${m.tipoServico.titulo}` : ''}` })),
                    ]}
                />
                <div className="form-group form-span-2">
                    <label className="form-label">Para *</label>
                    <div className="briefing-sim-nao">
                        {(['cliente', 'lead'] as const).map(opcao => (
                            <button key={opcao} type="button" aria-pressed={para === opcao}
                                className={`vital-btn vital-btn-sm ${para === opcao ? 'vital-btn-primary' : 'vital-btn-ghost'}`}
                                onClick={() => setPara(opcao)}>
                                {opcao === 'cliente' ? '👤 Cliente' : '🌱 Lead (ainda não é cliente)'}
                            </button>
                        ))}
                    </div>
                </div>
                {para === 'cliente' ? (
                    <div className="form-span-2"><SeletorCliente selecionado={cliente} onSelecionar={setCliente} /></div>
                ) : (
                    <CampoSelect
                        label="Lead *"
                        largo
                        value={leadId}
                        onChange={e => setLeadId(e.target.value)}
                        opcoes={[
                            { value: '', label: leads.length ? 'Selecione...' : 'Nenhum lead em aberto' },
                            ...leads.map(l => ({ value: l.id, label: `${l.nome}${l.email ? ` — ${l.email}` : l.celular ? ` — ${l.celular}` : ''}` })),
                        ]}
                    />
                )}
                <CampoTexto label="Título *" value={titulo} maxLength={100} placeholder="Ex: Casas do condomínio Vale Verde" onChange={e => setTitulo(e.target.value)} />
                <CampoTexto label="Data da conversa *" type="date" value={data} onChange={e => setData(e.target.value)} />
            </form>
            {para === 'lead' && (
                <p className="cel-sub">O briefing passa ao cliente quando o lead for convertido. O PDF e o contrato ficam para depois da conversão.</p>
            )}
        </Modal>
    );
};
