import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Fluxograma, type EdicaoNoQuadro, type TextoCard } from '../../components/fluxograma/Fluxograma';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { useAuth } from '../../services/auth.context';
import { ITipoServicoResumo, tiposServicoListar } from '../../services/catalogos.service';
import {
    ConexaoFluxo,
    etapaAtualizar,
    etapaBuscarFluxo,
    etapaCadastrar,
    etapaDeletar,
    EtapaResponse,
    etapaSalvarFluxo,
    TemplateFluxo,
} from '../../services/etapas.service';
import { faseAtualizar, faseCadastrar, type IFase } from '../../services/fases.service';
import { pode } from '../../services/permissoes.service';

interface ListarEtapaProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Põe a fase gravada no lugar dela, na ordem das colunas */
const juntarFase = (fases: IFase[], fase: IFase) =>
    [...fases.filter(f => f.id !== fase.id), fase].sort((a, b) => a.ordem - b.ordem || a.id - b.id);

/**
 * Templates do fluxograma (ADRs 013 e 015): um quadro por tipo de serviço, com todas as fases do catálogo
 * em colunas. Fases e etapas são criadas e editadas no próprio quadro. Com os associados à mostra,
 * o pai acumula as etapas dos filhos nas mesmas fases, como no projeto.
 */
export const ListarEtapa: React.FC<ListarEtapaProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'TIPO_SERVICO', 'criar');
    const podeEditar = pode(user, 'TIPO_SERVICO', 'editar');
    const podeExcluir = pode(user, 'TIPO_SERVICO', 'excluir');

    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [tipoId, setTipoId] = useState<number | null>(null);
    const [comAssociados, setComAssociados] = useState(true);
    const [template, setTemplate] = useState<TemplateFluxo | null>(null);
    /** Posições e setas como estão no quadro, ainda sem gravar. Texto, cards e fases já vão gravados */
    const [etapas, setEtapas] = useState<EtapaResponse[]>([]);
    const [conexoes, setConexoes] = useState<ConexaoFluxo[]>([]);
    const [alterado, setAlterado] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
    const [paraDesativar, setParaDesativar] = useState<EtapaResponse | null>(null);
    const criouPrimeiraFase = useRef(false);

    useEffect(() => {
        tiposServicoListar()
            .then(lista => {
                setTipos(lista);
                setTipoId(atual => atual ?? lista[0]?.id ?? null);
            })
            .catch(err => setErro(mensagemDe(err)));
    }, []);

    const tipo = tipos.find(t => t.id === tipoId);
    const temFilhos = Boolean(tipo?.filhosIds.length);

    const carregar = useCallback(async () => {
        if (tipoId === null) return;
        setCarregando(true);
        setErro(null);
        try {
            const dados = await etapaBuscarFluxo(tipoId, comAssociados);
            setTemplate(dados);
            setEtapas(dados.etapas);
            setConexoes(dados.conexoes);
            setAlterado(false);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [tipoId, comAssociados]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const semFases = template !== null && !template.fases.some(f => f.ativo);

    // Catálogo vazio: o quadro já começa com a "Fase 1", que pode ser renomeada
    useEffect(() => {
        if (!semFases || !podeCriar || criouPrimeiraFase.current) return;
        criouPrimeiraFase.current = true;
        faseCadastrar({ nome: 'Fase 1' })
            .then(fase => setTemplate(atual => atual && { ...atual, fases: juntarFase(atual.fases, fase) }))
            .catch(err => setFeedback({ type: 'error', message: mensagemDe(err) }));
    }, [semFases, podeCriar]);

    const mudar = (novas: EtapaResponse[], novasConexoes: ConexaoFluxo[]) => {
        setEtapas(novas);
        setConexoes(novasConexoes);
        setAlterado(true);
    };

    const salvar = async () => {
        setSalvando(true);
        try {
            // Etapas sem fase (anteriores às fases) ficam onde estão até alguém escolher a fase delas
            const posicoes = etapas.flatMap(e => (e.faseId ? [{ id: e.id, faseId: e.faseId, ordem: e.ordem }] : []));
            await etapaSalvarFluxo(posicoes, conexoes);
            setFeedback({ type: 'success', message: 'Template gravado. Os projetos assinados daqui em diante usam este fluxo.' });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    // As ações do quadro gravam na hora e atualizam só o que mudou, para não perder posições ainda sem gravar

    const renomearFase = async (faseId: number, nome: string) => {
        const fase = await faseAtualizar(faseId, { nome });
        setTemplate(atual => atual && { ...atual, fases: juntarFase(atual.fases, fase) });
        setFeedback({ type: 'info', message: `A fase agora se chama "${fase.nome}" em todos os tipos de serviço e projetos.` });
    };

    const novaFase = async (nome: string) => {
        const fase = await faseCadastrar({ nome });
        setTemplate(atual => atual && { ...atual, fases: juntarFase(atual.fases, fase) });
    };

    const novoCard = async (faseId: number, texto: TextoCard) => {
        if (tipoId === null) return;
        const nova = await etapaCadastrar({ tipoServicoId: texto.tipoServicoId ?? tipoId, faseId, titulo: texto.titulo, descricao: texto.descricao });
        // Entra no fim da coluna, como no backend
        setEtapas(atuais => {
            const ultima = Math.max(0, ...atuais.filter(e => e.faseId === faseId).map(e => e.ordem));
            return [...atuais, { ...nova, ordem: ultima + 1 }];
        });
    };

    const editarCard = async (etapa: EtapaResponse, texto: TextoCard) => {
        const atual = await etapaAtualizar(etapa.id, { titulo: texto.titulo, descricao: texto.descricao, tipoServicoId: texto.tipoServicoId });
        setEtapas(atuais => atuais.map(e => (e.id === etapa.id
            ? { ...e, titulo: atual.titulo, descricao: atual.descricao, tipoServicoId: atual.tipoServicoId, tipoServico: atual.tipoServico }
            : e)));
    };

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        const { id, titulo } = paraDesativar;
        setSalvando(true);
        try {
            await etapaDeletar(id);
            setEtapas(atuais => atuais.filter(e => e.id !== id));
            setConexoes(atuais => atuais.filter(c => c.origemId !== id && c.destinoId !== id));
            setFeedback({ type: 'success', message: `Etapa "${titulo}" desativada.` });
            setParaDesativar(null);
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    const edicao: EdicaoNoQuadro<EtapaResponse> = {
        textoCard: etapa => ({ titulo: etapa.titulo, descricao: etapa.descricao, tipoServicoId: etapa.tipoServicoId }),
        tipos: template?.tipos,
        renomearFase: podeEditar ? renomearFase : undefined,
        novaFase: podeCriar ? novaFase : undefined,
        novoCard: podeCriar ? novoCard : undefined,
        editarCard: podeEditar ? editarCard : undefined,
        excluirCard: podeExcluir ? setParaDesativar : undefined,
    };

    const renderTemplate = () => {
        if (carregando && !template) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando o template...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o template</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (!template) return null;
        if (semFases && !podeCriar) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🧱</div>
                    <h3>O quadro ainda não tem fases</h3>
                    <p>As fases são as colunas do fluxograma. Quem pode criar tipos de serviço monta a primeira.</p>
                </div>
            );
        }
        return (
            <>
                <div className="fluxo-barra">
                    <span className="cel-sub">
                        {etapas.length} etapa(s){alterado && ' · posições e setas sem gravar'}
                    </span>
                    <div className="fluxo-barra-acoes">
                        {podeEditar && alterado ? (
                            <>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={carregar} disabled={salvando}>Descartar</button>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={salvar} disabled={salvando}>
                                    {salvando ? 'Gravando...' : 'Gravar template'}
                                </button>
                            </>
                        ) : (
                            <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onNavigate?.('fases')}
                                title="A ordem das colunas é a mesma em todos os quadros">
                                ⇄ Ordem das fases
                            </button>
                        )}
                    </div>
                </div>
                <Fluxograma
                    fases={template.fases}
                    cards={etapas}
                    conexoes={conexoes}
                    editavel={podeEditar}
                    edicao={edicao}
                    todasAsFases
                    onMudar={mudar}
                    altura={560}
                    renderCard={etapa => (
                        <>
                            <div className="fluxo-card-titulo">{etapa.titulo}</div>
                            {etapa.descricao && <div className="fluxo-card-descricao" title={etapa.descricao}>{etapa.descricao}</div>}
                            {comAssociados && temFilhos && <span className="fluxo-card-tipo">{etapa.tipoServico.titulo}</span>}
                        </>
                    )}
                />
                {(podeCriar || podeEditar) && (
                    <p className="cel-sub fluxo-dica">
                        {etapas.length === 0 && 'Quadro em branco: use "+ Etapa" numa coluna para criar o primeiro card. '}
                        {podeEditar && 'Clique no card para descrever a etapa e no ✎ da coluna para renomear a fase (o nome muda em todos os tipos de serviço). '}
                        {podeEditar && 'Arraste o card para outra posição ou fase e ligue os pontos dos cards para criar setas; selecione a seta e tecle Delete para apagar.'}
                    </p>
                )}
            </>
        );
    };

    return (
        <MainLayout currentView="etapas" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1200px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Templates</span>
                        <h1 className="welcome-title">Fluxos dos Serviços</h1>
                        <p className="welcome-subtitle">O fluxograma de cada tipo de serviço. Na assinatura do contrato, ele é copiado para o projeto</p>
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="filtros-os">
                        <select
                            className="vital-input sem-icone"
                            value={tipoId ?? ''}
                            onChange={e => setTipoId(e.target.value ? Number(e.target.value) : null)}
                            aria-label="Tipo de serviço"
                            disabled={alterado}
                            title={alterado ? 'Grave ou descarte as mudanças do fluxo antes' : undefined}
                        >
                            {tipos.length === 0 && <option value="">Nenhum tipo de serviço cadastrado</option>}
                            {tipos.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}
                        </select>
                        {temFilhos && (
                            <label className="checkbox-label">
                                <input type="checkbox" checked={comAssociados} onChange={e => setComAssociados(e.target.checked)} disabled={alterado} />
                                Com as etapas dos serviços associados
                            </label>
                        )}
                    </div>
                    {tipo && <p className="cliente-busca-dica">{tipo.descricao}</p>}
                </div>

                <div className="dashboard-panel-card">{renderTemplate()}</div>

                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar etapa"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={salvando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar a etapa <strong>{paraDesativar.titulo}</strong>? Ela sai do template e das setas;
                        os projetos já criados continuam com a cópia deles.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarEtapa;
