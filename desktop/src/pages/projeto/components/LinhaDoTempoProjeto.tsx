import React, { useCallback, useEffect, useState } from 'react';
import { Fluxograma, type EdicaoNoQuadro, type TextoCard } from '../../../components/fluxograma/Fluxograma';
import { Alert } from '../../../components/ui/Alert';
import { ITipoServicoResumo, tiposServicoListar } from '../../../services/catalogos.service';
import type { ConexaoFluxo } from '../../../services/etapas.service';
import {
    ItemLinhaDoTempo,
    LinhaDoTempoProjeto as LinhaDoTempo,
    linhaDoTempoBuscar,
    linhaDoTempoCadastrar,
    linhaDoTempoCopiarTemplates,
    linhaDoTempoSalvarFluxo,
} from '../../../services/projetos.service';
import { EtapaProjetoModal } from './EtapaProjetoModal';

interface LinhaDoTempoProjetoProps {
    projetoId: number;
    /** Editar em Projetos: arrastar, ligar, criar, concluir e remover etapas. Sem ele, só leitura */
    podeEditar: boolean;
    podeCriarOs: boolean;
    onNovaOs?: (item: ItemLinhaDoTempo) => void;
    onAbrirOs?: (osId: number) => void;
    /** Sem ele, o card não abre (painel da tela Início) */
    detalhavel?: boolean;
    altura?: number;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Linha do tempo do projeto (ADRs 013 e 015): o fluxograma copiado dos templates na assinatura,
 * com as fases em colunas e as OS de cada etapa no card. A etapa feita à mão nasce no próprio quadro.
 */
export const LinhaDoTempoProjeto: React.FC<LinhaDoTempoProjetoProps> = ({
    projetoId, podeEditar, podeCriarOs, onNovaOs, onAbrirOs, detalhavel = true, altura = 520,
}) => {
    const [dados, setDados] = useState<LinhaDoTempo | null>(null);
    const [itens, setItens] = useState<ItemLinhaDoTempo[]>([]);
    const [conexoes, setConexoes] = useState<ConexaoFluxo[]>([]);
    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [alterado, setAlterado] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [aviso, setAviso] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
    const [aberto, setAberto] = useState<ItemLinhaDoTempo | null>(null);

    const aplicar = (linha: LinhaDoTempo) => {
        setDados(linha);
        setItens(linha.itens);
        setConexoes(linha.conexoes);
        setAlterado(false);
    };

    const carregar = useCallback(async () => {
        setErro(null);
        try {
            aplicar(await linhaDoTempoBuscar(projetoId));
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [projetoId]);

    useEffect(() => {
        setCarregando(true);
        carregar();
    }, [carregar]);

    useEffect(() => {
        if (podeEditar) tiposServicoListar().then(setTipos).catch(() => setTipos([]));
    }, [podeEditar]);

    const mudar = (novos: ItemLinhaDoTempo[], novasConexoes: ConexaoFluxo[]) => {
        setItens(novos);
        setConexoes(novasConexoes);
        setAlterado(true);
    };

    const salvar = async () => {
        setSalvando(true);
        try {
            const posicoes = itens.flatMap(i => (i.faseId ? [{ id: i.id, faseId: i.faseId, ordem: i.ordem }] : []));
            aplicar(await linhaDoTempoSalvarFluxo(projetoId, posicoes, conexoes));
            setAviso({ type: 'success', message: 'Fluxograma do projeto gravado.' });
        } catch (err) {
            setAviso({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    // Tipos para a etapa feita à mão: primeiro os que já estão no projeto, depois o resto do catálogo
    const tiposDoProjeto = [...new Map(itens.map(i => [i.tipoServico.id, i.tipoServico])).values()];
    const tiposDoQuadro = [
        ...tiposDoProjeto,
        ...tipos.filter(t => !tiposDoProjeto.some(p => p.id === t.id)).map(t => ({ id: t.id, titulo: t.titulo })),
    ];

    const novoCard = async (faseId: number, texto: TextoCard) => {
        const tipoServicoId = texto.tipoServicoId ?? tiposDoQuadro[0]?.id;
        if (!tipoServicoId) throw new Error('Nenhum tipo de serviço disponível para a etapa.');
        const novo = await linhaDoTempoCadastrar(projetoId, { tipoServicoId, faseId, titulo: texto.titulo, descricao: texto.descricao });
        setItens(atuais => {
            const ultima = Math.max(0, ...atuais.filter(i => i.faseId === faseId).map(i => i.ordem));
            return [...atuais, { ...novo, ordensDeServico: novo.ordensDeServico ?? [], ordem: ultima + 1 }];
        });
    };

    const edicao: EdicaoNoQuadro<ItemLinhaDoTempo> | undefined = podeEditar
        ? { textoCard: item => ({ titulo: item.titulo, descricao: item.descricao, tipoServicoId: item.tipoServicoId }), tipos: tiposDoQuadro, novoCard }
        : undefined;

    const trazerTemplates = async () => {
        setSalvando(true);
        try {
            const { copiadas, ...linha } = await linhaDoTempoCopiarTemplates(projetoId);
            aplicar(linha);
            setAviso(copiadas
                ? { type: 'success', message: `${copiadas} etapa(s) trazida(s) dos templates.` }
                : { type: 'info', message: 'Nenhuma etapa nova nos templates dos tipos do contrato.' });
        } catch (err) {
            setAviso({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    if (carregando) {
        return (
            <div className="estado-lista">
                <div className="loading-spinner-ring" />
                <p>Carregando a linha do tempo...</p>
            </div>
        );
    }
    if (erro || !dados) {
        return (
            <div className="estado-lista">
                <div className="estado-lista-icone">⚠️</div>
                <h3>Não foi possível carregar a linha do tempo</h3>
                <p>{erro}</p>
                <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
            </div>
        );
    }

    const concluidas = itens.filter(i => i.dataConclusao).length;

    return (
        <>
            {aviso && <Alert type={aviso.type} onClose={() => setAviso(null)}>{aviso.message}</Alert>}
            {podeEditar && (
                <div className="fluxo-barra">
                    <span className="cel-sub">
                        {itens.length} etapa(s) · {concluidas} concluída(s){alterado && ' · alterações sem gravar'}
                    </span>
                    <div className="fluxo-barra-acoes">
                        {alterado ? (
                            <>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={carregar} disabled={salvando}>Descartar</button>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={salvar} disabled={salvando}>
                                    {salvando ? 'Gravando...' : 'Gravar fluxograma'}
                                </button>
                            </>
                        ) : (
                            <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={trazerTemplates} disabled={salvando}
                                title="Copia as etapas dos templates dos tipos do contrato que ainda não estão no projeto">
                                ⤓ Trazer etapas dos templates
                            </button>
                        )}
                    </div>
                </div>
            )}

            {itens.length === 0 && (
                <p className="cel-sub">
                    O projeto ainda não tem etapas. Elas vêm dos templates dos tipos de serviço do contrato
                    {podeEditar ? ': monte os templates em "Fluxos dos Serviços" e use "Trazer etapas dos templates", ou crie uma etapa com "+ Etapa" na coluna.' : '.'}
                </p>
            )}
            {(itens.length > 0 || podeEditar) && (
                <Fluxograma
                    fases={dados.fases}
                    cards={itens}
                    conexoes={conexoes}
                    editavel={podeEditar}
                    onMudar={mudar}
                    edicao={edicao}
                    onAbrirCard={item => (detalhavel && !alterado ? setAberto(item) : undefined)}
                    classeCard={item => (item.dataConclusao ? 'is-concluido' : '')}
                    altura={altura}
                    renderCard={item => (
                        <>
                            <div className="fluxo-card-titulo" title={item.descricao ?? undefined}>{item.titulo}</div>
                            <span className="fluxo-card-tipo">{item.tipoServico.titulo}</span>
                            <div className="fluxo-card-rodape">
                                <span>{item.ordensDeServico.length ? `📋 ${item.ordensDeServico.length} OS` : 'Sem OS'}</span>
                                {item.dataConclusao && <span>✓ concluída</span>}
                            </div>
                        </>
                    )}
                />
            )}

            {aberto && (
                <EtapaProjetoModal
                    projetoId={projetoId}
                    item={aberto}
                    // Sem o catálogo (só leitura), bastam os tipos que já estão no projeto
                    tipos={tipos.length ? tipos : [...new Map(itens.map(i => [i.tipoServico.id, { ...i.tipoServico, descricao: '', filhosIds: [] }])).values()]}
                    podeEditar={podeEditar}
                    podeCriarOs={podeCriarOs && Boolean(onNovaOs)}
                    onFechar={() => setAberto(null)}
                    onSalva={() => { setAberto(null); carregar(); }}
                    onNovaOs={item => { setAberto(null); onNovaOs?.(item); }}
                    onAbrirOs={osId => { setAberto(null); onAbrirOs?.(osId); }}
                />
            )}
        </>
    );
};
