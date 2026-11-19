import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoSelect, CampoTextarea, CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import type { ITipoServicoResumo } from '../../../services/catalogos.service';
import type { IFase } from '../../../services/fases.service';
import {
    ItemLinhaDoTempo,
    linhaDoTempoAtualizar,
    linhaDoTempoCadastrar,
    linhaDoTempoDeletar,
} from '../../../services/projetos.service';
import { formatarDataCalendario } from '../../../utils/formatters';
import { SituacaoBadge } from '../../ordemServico/components/OsBadges';

interface EtapaProjetoModalProps {
    projetoId: number;
    /** Nulo cria uma etapa à mão, no fim da coluna da fase */
    item: ItemLinhaDoTempo | null;
    fases: IFase[];
    tipos: ITipoServicoResumo[];
    /** Editar em Projetos: muda a etapa, conclui e remove */
    podeEditar: boolean;
    /** Criar em OS: mostra o botão de nova OS na etapa */
    podeCriarOs: boolean;
    onFechar: () => void;
    /** Algo mudou no banco: quem abriu recarrega a linha do tempo */
    onSalva: () => void;
    onNovaOs: (item: ItemLinhaDoTempo) => void;
    onAbrirOs: (osId: number) => void;
}

const LIMITE_TITULO = 100;
const LIMITE_DESCRICAO = 255;
const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Etapa da linha do tempo do projeto (ADR 013): dados, conclusão e as OS que trabalham nela */
export const EtapaProjetoModal: React.FC<EtapaProjetoModalProps> = ({
    projetoId, item, fases, tipos, podeEditar, podeCriarOs, onFechar, onSalva, onNovaOs, onAbrirOs,
}) => {
    const ativas = fases.filter(f => f.ativo);
    const [titulo, setTitulo] = useState(item?.titulo ?? '');
    const [descricao, setDescricao] = useState(item?.descricao ?? '');
    const [tipoServicoId, setTipoServicoId] = useState(String(item?.tipoServicoId ?? tipos[0]?.id ?? ''));
    const [faseId, setFaseId] = useState(String(item?.faseId ?? ativas[0]?.id ?? ''));
    const [processando, setProcessando] = useState(false);
    const [confirmarRemocao, setConfirmarRemocao] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const executar = async (acao: () => Promise<unknown>) => {
        setProcessando(true);
        setErro(null);
        try {
            await acao();
            onSalva();
        } catch (err) {
            setErro(mensagemDe(err));
            setProcessando(false);
        }
    };

    const salvar = (evento: React.FormEvent) => {
        evento.preventDefault();
        if (!titulo.trim()) return setErro('Informe o título da etapa.');
        const dados = { titulo: titulo.trim(), descricao: descricao.trim() || null, tipoServicoId: Number(tipoServicoId) };
        if (item) return executar(() => linhaDoTempoAtualizar(projetoId, item.id, dados));
        if (!faseId) return setErro('Escolha a fase da etapa.');
        return executar(() => linhaDoTempoCadastrar(projetoId, { ...dados, faseId: Number(faseId) }));
    };

    const concluida = Boolean(item?.dataConclusao);
    const ordens = item?.ordensDeServico ?? [];

    return (
        <Modal
            titulo={item ? item.titulo : 'Nova etapa no projeto'}
            larguraMaxima="640px"
            onFechar={onFechar}
            bloqueado={processando}
            acoes={
                <>
                    {item && podeEditar && (
                        <button
                            type="button"
                            className="vital-btn vital-btn-danger-soft"
                            onClick={() => setConfirmarRemocao(true)}
                            disabled={processando || ordens.length > 0}
                            title={ordens.length > 0 ? 'Etapa com OS ativa não sai do fluxograma' : undefined}
                        >
                            Remover
                        </button>
                    )}
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={processando}>
                        {podeEditar ? 'Cancelar' : 'Fechar'}
                    </button>
                    {podeEditar && (
                        <button type="submit" form="form-etapa-projeto" className="vital-btn vital-btn-primary" disabled={processando}>
                            {processando ? 'Salvando...' : 'Salvar etapa'}
                        </button>
                    )}
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}

            {confirmarRemocao && item ? (
                <Alert type="warning" title="Remover a etapa do fluxograma?">
                    <p>As setas dela também saem. O template do tipo de serviço não muda.</p>
                    <div className="cel-acoes">
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => setConfirmarRemocao(false)} disabled={processando}>
                            Não
                        </button>
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" disabled={processando}
                            onClick={() => executar(() => linhaDoTempoDeletar(projetoId, item.id))}>
                            Sim, remover
                        </button>
                    </div>
                </Alert>
            ) : null}

            <form id="form-etapa-projeto" onSubmit={salvar} className="form-grid">
                <CampoTexto
                    label="Título *"
                    largo
                    value={titulo}
                    maxLength={LIMITE_TITULO}
                    onChange={e => setTitulo(e.target.value)}
                    disabled={!podeEditar}
                />
                {!item && (
                    <CampoSelect
                        label="Fase (coluna) *"
                        value={faseId}
                        onChange={e => setFaseId(e.target.value)}
                        opcoes={[{ value: '', label: 'Selecione...' }, ...ativas.map(f => ({ value: f.id, label: f.nome }))]}
                    />
                )}
                <CampoSelect
                    label="Tipo de serviço *"
                    value={tipoServicoId}
                    onChange={e => setTipoServicoId(e.target.value)}
                    disabled={!podeEditar}
                    opcoes={tipos.map(t => ({ value: t.id, label: t.titulo }))}
                />
                <CampoTextarea
                    label="Descrição"
                    largo
                    value={descricao}
                    maxLength={LIMITE_DESCRICAO}
                    onChange={e => setDescricao(e.target.value)}
                    disabled={!podeEditar}
                />
            </form>

            {item && (
                <>
                    <div className="cliente-subsecao">
                        <h4>Conclusão</h4>
                        <div className="fluxo-barra">
                            <span className={concluida ? 'cel-texto' : 'cel-sub'}>
                                {concluida ? `Concluída em ${formatarDataCalendario(item.dataConclusao)}` : 'Em aberto'}
                            </span>
                            {podeEditar && (
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" disabled={processando}
                                    onClick={() => executar(() => linhaDoTempoAtualizar(projetoId, item.id, { concluida: !concluida }))}>
                                    {concluida ? 'Reabrir etapa' : '✓ Marcar como concluída'}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="cliente-subsecao">
                        <div className="fluxo-barra">
                            <h4 style={{ margin: 0 }}>Ordens de serviço da etapa</h4>
                            {podeCriarOs && (
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={() => onNovaOs(item)} disabled={processando}>
                                    + Nova OS nesta etapa
                                </button>
                            )}
                        </div>
                        {ordens.length === 0 ? (
                            <p className="cel-sub">Nenhuma OS nesta etapa.</p>
                        ) : (
                            <ul className="ficha-lista">
                                {ordens.map(os => (
                                    <li key={os.id}>
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onAbrirOs(os.id)}>
                                            #{os.id} {os.titulo}
                                        </button>
                                        <span className="cel-sub"> · {os.responsavel.username} · prazo {formatarDataCalendario(os.dataPrazo)} </span>
                                        <SituacaoBadge situacao={os.situacao} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </>
            )}
        </Modal>
    );
};
