import React from 'react';
import { CampoSelect, CampoTextarea, CampoTexto } from '../../../components/ui/form/Campos';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import type { ITipoServicoResumo } from '../../../services/catalogos.service';
import type { CatalogosOs, EtapaParaOs, ProjetoDaOs } from '../hooks/useOsForm';
import { LIMITE_DESCRICAO, LIMITE_OBSERVACAO, LIMITE_TITULO, OsFormState, ServicoFormItem } from '../os.form';
import { ClienteSelecionado, descreverImovel } from '../clienteSelecionado';
import { hojeInputDate } from '../../../utils/formatters';
import { SeletorCliente } from './SeletorCliente';

type OnChangeCampo = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;

interface SecaoFormOsProps {
    form: OsFormState;
    onChange: OnChangeCampo;
}

// -------------------------------------------------------------------------
// Projeto (OS nova e OS de projeto): cliente e imóvel vêm do contrato
// -------------------------------------------------------------------------

interface SecaoProjetoOsProps extends SecaoFormOsProps {
    projeto: ProjetoDaOs;
    /** Etapas da linha do tempo do projeto (ADR 013) */
    etapas: EtapaParaOs[];
}

export const SecaoProjetoOs: React.FC<SecaoProjetoOsProps> = ({ projeto, etapas, form, onChange }) => (
    <SecaoCard titulo="🏗️ Projeto" descricao="A OS pertence ao projeto. Cliente e imóvel vêm do contrato e não mudam aqui.">
        <div className="ficha-grid contrato-dados">
            <div className="form-span-2"><strong>Projeto:</strong> nº {projeto.id} — {projeto.titulo}</div>
            <div className="form-span-2"><strong>Cliente:</strong> {projeto.cliente}</div>
            <div className="form-span-2"><strong>Imóvel:</strong> {projeto.imovel}</div>
        </div>
        <div className="form-grid" style={{ marginTop: '1rem' }}>
            <CampoSelect
                label="Etapa da linha do tempo"
                largo
                name="linhaDoTempoId"
                value={form.linhaDoTempoId ?? ''}
                onChange={onChange}
                opcoes={[
                    { value: '', label: etapas.length ? 'Fora do fluxograma' : 'O projeto ainda não tem etapas' },
                    ...etapas.map(e => ({ value: e.id, label: `${e.fase} · ${e.titulo}` })),
                ]}
            />
        </div>
    </SecaoCard>
);

// -------------------------------------------------------------------------
// Cliente e imóvel (só OS antiga, criada antes dos projetos)
// -------------------------------------------------------------------------

interface SecaoClienteOsProps extends SecaoFormOsProps {
    cliente: ClienteSelecionado | null;
    onSelecionarCliente: (c: ClienteSelecionado | null) => void;
}

export const SecaoClienteOs: React.FC<SecaoClienteOsProps> = ({ form, onChange, cliente, onSelecionarCliente }) => (
    <SecaoCard
        titulo="👤 Cliente e Imóvel"
        descricao="Cliente contratante e, opcionalmente, o imóvel do cliente onde o serviço será executado."
    >
        <SeletorCliente selecionado={cliente} onSelecionar={onSelecionarCliente} />

        {cliente && (
            <div className="form-grid" style={{ marginTop: '1.25rem' }}>
                <CampoSelect
                    label="Imóvel"
                    name="imovelId"
                    largo
                    value={form.imovelId ?? ''}
                    onChange={onChange}
                    opcoes={[
                        { value: '', label: cliente.imoveis.length ? 'Sem imóvel vinculado' : 'Cliente sem imóveis cadastrados' },
                        ...cliente.imoveis.map(i => ({ value: i.id, label: descreverImovel(i) })),
                    ]}
                    disabled={cliente.imoveis.length === 0}
                />
            </div>
        )}
    </SecaoCard>
);

// -------------------------------------------------------------------------
// Dados gerais
// -------------------------------------------------------------------------

interface SecaoDadosOsProps extends SecaoFormOsProps {
    catalogos: CatalogosOs;
    usuarioLogadoId?: string;
    /** Na edição, a situação muda pela ficha da OS, que aplica a regra do revisor */
    modoEdicao: boolean;
}

export const SecaoDadosOs: React.FC<SecaoDadosOsProps> = ({ form, onChange, catalogos, usuarioLogadoId, modoEdicao }) => {
    const opcoesUsuario = [
        { value: '', label: 'Selecione...' },
        ...catalogos.usuarios.map(u => ({
            value: u.id,
            label: `${u.username}${u.id === usuarioLogadoId ? ' (você)' : ''} — ${u.email}`,
        })),
    ];

    return (
        <SecaoCard titulo="📋 Dados da Ordem de Serviço" descricao="Identificação, situação e equipe responsável.">
            <div className="form-grid">
                <CampoTexto
                    label="Título *" name="titulo" required largo
                    maxLength={LIMITE_TITULO}
                    placeholder="Ex: Projeto arquitetônico residencial — Casa Alvorada"
                    value={form.titulo} onChange={onChange}
                />
                <CampoTextarea
                    label={`Descrição (${form.descricao.length}/${LIMITE_DESCRICAO})`} name="descricao" largo
                    maxLength={LIMITE_DESCRICAO}
                    placeholder="Escopo, observações gerais e particularidades da contratação"
                    value={form.descricao} onChange={onChange}
                />
                <CampoSelect
                    label={modoEdicao ? 'Situação (muda pela ficha da OS)' : 'Situação inicial'} name="situacaoId"
                    value={form.situacaoId ?? ''} onChange={onChange}
                    disabled={modoEdicao}
                    opcoes={[
                        { value: '', label: 'Sem situação definida' },
                        ...catalogos.situacoes.map(s => ({ value: s.id, label: `${s.nome} (${s.categoria.nome})` })),
                    ]}
                />
                <CampoSelect
                    label="Responsável *" name="responsavelId" required
                    value={form.responsavelId} onChange={onChange}
                    opcoes={opcoesUsuario}
                />
                <CampoSelect
                    label="Revisor *" name="revisorId" required
                    value={form.revisorId} onChange={onChange}
                    opcoes={opcoesUsuario}
                />
            </div>
        </SecaoCard>
    );
};

// -------------------------------------------------------------------------
// Prazos
// -------------------------------------------------------------------------

export const SecaoPrazosOs: React.FC<SecaoFormOsProps & { modoEdicao: boolean }> = ({ form, onChange, modoEdicao }) => (
    <SecaoCard
        titulo="📅 Prazos"
        descricao="Início e prazo são preenchidos à mão. A finalização é gravada também quando o revisor conclui a OS."
    >
        <div className="form-grid" style={{ '--form-col-min': '200px' } as React.CSSProperties}>
            <CampoTexto
                label="Data de Início" name="dataInicio" type="date"
                max={form.dataPrazo || undefined}
                value={form.dataInicio} onChange={onChange}
            />
            <CampoTexto
                label="Prazo de Entrega *" name="dataPrazo" type="date" required
                min={modoEdicao ? undefined : hojeInputDate()}
                value={form.dataPrazo} onChange={onChange}
            />
            <CampoTexto
                label="Data de Recebimento" name="dataRecebido" type="date"
                value={form.dataRecebido} onChange={onChange}
            />
            <CampoTexto
                label="Data de Finalização" name="dataFinalizacao" type="date"
                min={form.dataRecebido || undefined}
                value={form.dataFinalizacao} onChange={onChange}
            />
        </div>
    </SecaoCard>
);

// -------------------------------------------------------------------------
// Serviços
// -------------------------------------------------------------------------

interface SecaoServicosOsProps {
    servicos: ServicoFormItem[];
    tiposServico: ITipoServicoResumo[];
    onAdicionar: () => void;
    onAlterar: (chave: string, alteracao: Partial<Pick<ServicoFormItem, 'tipoServicoId' | 'observacao'>>) => void;
    onRemover: (chave: string) => void;
    /** Sem o callback, a ação não aparece (usuário sem o papel necessário) */
    onCadastrarTipo?: () => void;
}

export const SecaoServicosOs: React.FC<SecaoServicosOsProps> = ({
    servicos, tiposServico, onAdicionar, onAlterar, onRemover, onCadastrarTipo,
}) => {
    const tiposPorId = new Map(tiposServico.map(t => [t.id, t]));
    const podeAdicionar = servicos.length < tiposServico.length;

    return (
        <SecaoCard
            titulo="🛠️ Serviços"
            descricao="Tipos de serviço contratados nesta OS. Cada tipo pode aparecer apenas uma vez."
            acao={
                <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={onAdicionar} disabled={!podeAdicionar}>
                    + Adicionar serviço
                </button>
            }
        >
            {tiposServico.length === 0 ? (
                <div className="estado-lista" style={{ padding: '1.5rem' }}>
                    <p>Nenhum tipo de serviço cadastrado.</p>
                    {onCadastrarTipo && (
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={onCadastrarTipo}>
                            Cadastrar Tipo de Serviço
                        </button>
                    )}
                </div>
            ) : (
                <div className="servicos-os-lista">
                    {servicos.map((servico, indice) => {
                        // Oculta tipos já usados em outras linhas
                        const usadosEmOutras = new Set(
                            servicos.filter(s => s.chave !== servico.chave).map(s => s.tipoServicoId)
                        );
                        const tipoSelecionado = servico.tipoServicoId ? tiposPorId.get(servico.tipoServicoId) : undefined;

                        return (
                            <div key={servico.chave} className="servico-os-linha">
                                <span className="servico-os-indice">{indice + 1}</span>
                                <CampoSelect
                                    label="Tipo de Serviço *"
                                    value={servico.tipoServicoId ?? ''}
                                    onChange={e => onAlterar(servico.chave, { tipoServicoId: e.target.value ? Number(e.target.value) : null })}
                                    opcoes={[
                                        { value: '', label: 'Selecione...' },
                                        ...tiposServico
                                            .filter(t => !usadosEmOutras.has(t.id))
                                            .map(t => ({ value: t.id, label: t.titulo })),
                                    ]}
                                    extra={tipoSelecionado && <span className="cel-sub">{tipoSelecionado.descricao}</span>}
                                />
                                <CampoTexto
                                    label="Observação"
                                    maxLength={LIMITE_OBSERVACAO}
                                    placeholder="Detalhes específicos deste serviço"
                                    value={servico.observacao}
                                    onChange={e => onAlterar(servico.chave, { observacao: e.target.value })}
                                />
                                <button
                                    type="button"
                                    className="vital-btn vital-btn-sm vital-btn-danger-soft servico-os-remover"
                                    onClick={() => onRemover(servico.chave)}
                                    disabled={servicos.length === 1}
                                    title={servicos.length === 1 ? 'A OS precisa de ao menos um serviço' : 'Remover serviço'}
                                >
                                    🗑️
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </SecaoCard>
    );
};
