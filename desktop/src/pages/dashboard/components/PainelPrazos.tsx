import React, { useCallback, useEffect, useState } from 'react';
import { montarCaminho } from '../../../routes/paths';
import { useAuth } from '../../../services/auth.context';
import { GrupoPrazo, osBuscarPrazos, OrdemServicoResponse, PainelPrazos as DadosPainel } from '../../../services/ordensServico.service';
import { pode } from '../../../services/permissoes.service';
import { formatarDataCalendario } from '../../../utils/formatters';
import { FiltrosOs } from '../../ordemServico/components/FiltrosOs';
import { SituacaoBadge, TagsOs } from '../../ordemServico/components/OsBadges';
import { OsDetalhesModal } from '../../ordemServico/components/OsDetalhesModal';
import { useCatalogosVisao } from '../../ordemServico/hooks/useCatalogosVisao';
import { CLASSE_CATEGORIA, FILTROS_VAZIOS, FiltrosVisao, filtrosParaApi } from '../../ordemServico/os.visao';

interface PainelPrazosProps {
    onNavigate?: (view: string) => void;
}

type Escopo = 'minhas' | 'todas';

const ListaGrupo: React.FC<{ titulo: string; classe: string; grupo: GrupoPrazo; vazio: string; onAbrir: (os: OrdemServicoResponse) => void }> = ({
    titulo, classe, grupo, vazio, onAbrir,
}) => (
    <section className={`dashboard-panel-card painel-grupo ${classe}`}>
        <div className="panel-header">
            <h3 className="section-title">{titulo}</h3>
            <span className="badge-count">{grupo.total}</span>
        </div>
        {grupo.ordens.length === 0 ? (
            <p className="cel-sub">{vazio}</p>
        ) : (
            <ul className="painel-lista">
                {grupo.ordens.map(os => (
                    <li key={os.id}>
                        <button type="button" className="painel-item" onClick={() => onAbrir(os)}>
                            <span className="painel-item-texto">
                                <span className="cel-principal">#{os.id} {os.titulo}</span>
                                <span className="cel-sub">
                                    {os.projeto ? `${os.projeto.titulo} · ` : ''}Prazo {formatarDataCalendario(os.dataPrazo)} · {os.responsavel.username}
                                </span>
                                <TagsOs tags={os.tags} />
                            </span>
                            <SituacaoBadge situacao={os.situacao} />
                        </button>
                    </li>
                ))}
            </ul>
        )}
        {grupo.total > grupo.ordens.length && (
            <p className="cel-sub">Mostrando {grupo.ordens.length} de {grupo.total}, pelo prazo mais próximo.</p>
        )}
    </section>
);

/**
 * Painel de prazos (ADR 009): OS abertas atrasadas, vencendo hoje e nos próximos 7 dias, e o total por categoria.
 * O atraso é calculado pela data, sem mudar a situação (regra 6).
 */
export const PainelPrazos: React.FC<PainelPrazosProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const { situacoes, tags } = useCatalogosVisao();
    const [escopo, setEscopo] = useState<Escopo>('minhas');
    const [filtros, setFiltros] = useState<FiltrosVisao>(FILTROS_VAZIOS);
    const [painel, setPainel] = useState<DadosPainel | null>(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [osDetalhes, setOsDetalhes] = useState<OrdemServicoResponse | null>(null);
    const podeVerOs = pode(user, 'OS', 'ver');

    const carregar = useCallback(async () => {
        if (!podeVerOs) return;
        setCarregando(true);
        setErro(null);
        try {
            setPainel(await osBuscarPrazos({
                ...filtrosParaApi(filtros),
                usuarioId: escopo === 'minhas' ? user?.id : undefined,
            }));
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
        } finally {
            setCarregando(false);
        }
    }, [filtros, escopo, user?.id, podeVerOs]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    if (!podeVerOs) {
        return (
            <section className="dashboard-panel-card estado-lista">
                <div className="estado-lista-icone">🔒</div>
                <h3>Painel de prazos</h3>
                <p>O seu cargo não consulta ordens de serviço.</p>
            </section>
        );
    }

    const totalCategorias = painel
        ? painel.porCategoria.reduce((soma, c) => soma + c.total, 0) + painel.semSituacao
        : 0;
    const emRevisao = painel?.porCategoria.find(c => c.codigo === 'EM_REVISAO')?.total ?? 0;

    return (
        <section className="painel-prazos">
            <div className="painel-prazos-topo">
                <h3 className="section-title">Painel de prazos</h3>
                <div className="gantt-escalas" role="group" aria-label="OS do painel">
                    <button type="button" className={escopo === 'minhas' ? 'is-ativa' : undefined} aria-pressed={escopo === 'minhas'}
                        onClick={() => setEscopo('minhas')}>Minhas OS</button>
                    <button type="button" className={escopo === 'todas' ? 'is-ativa' : undefined} aria-pressed={escopo === 'todas'}
                        onClick={() => setEscopo('todas')}>Todas</button>
                </div>
                <div className="cliente-header-acoes">
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onNavigate?.('linha-do-tempo')}>
                        🗓️ Linha do tempo
                    </button>
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onNavigate?.('kanban-os')}>
                        🗂️ Kanban
                    </button>
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={carregar} disabled={carregando}>
                        🔄 Atualizar
                    </button>
                </div>
            </div>

            <FiltrosOs valor={filtros} onMudar={setFiltros} situacoes={situacoes} tags={tags} />

            {erro && (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o painel</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            )}

            {!erro && !painel && carregando && (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando o painel...</p>
                </div>
            )}

            {!erro && painel && (
                <>
                    <div className="metrics-grid">
                        <div className="metric-card painel-metrica is-vencida">
                            <div className="metric-data">
                                <span className="metric-label">Prazo vencido</span>
                                <h2 className="metric-value">{painel.atrasadas.total}</h2>
                                <span className="metric-trend neutral">OS abertas com prazo antes de hoje</span>
                            </div>
                        </div>
                        <div className="metric-card painel-metrica is-hoje">
                            <div className="metric-data">
                                <span className="metric-label">Vencem hoje</span>
                                <h2 className="metric-value">{painel.venceHoje.total}</h2>
                                <span className="metric-trend neutral">{formatarDataCalendario(painel.hoje)}</span>
                            </div>
                        </div>
                        <div className="metric-card painel-metrica is-proximos">
                            <div className="metric-data">
                                <span className="metric-label">Próximos {painel.diasProximos} dias</span>
                                <h2 className="metric-value">{painel.proximosDias.total}</h2>
                                <span className="metric-trend neutral">De amanhã a hoje + {painel.diasProximos}</span>
                            </div>
                        </div>
                        <div className="metric-card painel-metrica is-revisao">
                            <div className="metric-data">
                                <span className="metric-label">Em revisão</span>
                                <h2 className="metric-value">{emRevisao}</h2>
                                <span className="metric-trend neutral">Aguardando o revisor</span>
                            </div>
                        </div>
                    </div>

                    <div className="dashboard-panel-card painel-categorias">
                        <div className="panel-header">
                            <h3 className="section-title">OS por categoria</h3>
                            <span className="badge-count">{totalCategorias} OS ativas</span>
                        </div>
                        {totalCategorias > 0 && (
                            <div className="painel-barra-categorias" aria-hidden="true">
                                {painel.porCategoria.filter(c => c.total > 0).map(c => (
                                    <span key={c.codigo} className={CLASSE_CATEGORIA[c.codigo]} style={{ flexGrow: c.total }} />
                                ))}
                                {painel.semSituacao > 0 && <span className="is-sem-situacao" style={{ flexGrow: painel.semSituacao }} />}
                            </div>
                        )}
                        <ul className="painel-legenda">
                            {painel.porCategoria.map(c => (
                                <li key={c.codigo} className={CLASSE_CATEGORIA[c.codigo]}>{c.nome}: <strong>{c.total}</strong></li>
                            ))}
                            {painel.semSituacao > 0 && <li className="is-sem-situacao">Sem situação: <strong>{painel.semSituacao}</strong></li>}
                        </ul>
                    </div>

                    <div className="painel-grupos">
                        <ListaGrupo titulo="⏰ Prazo vencido" classe="is-vencida" grupo={painel.atrasadas} vazio="Nenhuma OS aberta com prazo vencido." onAbrir={setOsDetalhes} />
                        <ListaGrupo titulo="📌 Vencem hoje" classe="is-hoje" grupo={painel.venceHoje} vazio="Nenhuma OS vence hoje." onAbrir={setOsDetalhes} />
                        <ListaGrupo titulo={`📅 Próximos ${painel.diasProximos} dias`} classe="is-proximos" grupo={painel.proximosDias}
                            vazio="Nenhuma OS vence nos próximos dias." onAbrir={setOsDetalhes} />
                    </div>
                </>
            )}

            {osDetalhes && (
                <OsDetalhesModal
                    os={osDetalhes}
                    onFechar={() => setOsDetalhes(null)}
                    onAlterada={carregar}
                    onEditar={pode(user, 'OS', 'editar') ? os => onNavigate?.(montarCaminho('editar-os', { id: os.id })) : undefined}
                />
            )}
        </section>
    );
};
