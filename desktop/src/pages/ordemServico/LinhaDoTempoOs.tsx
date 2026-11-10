import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { LIMITE_VISOES, osBuscarParaVisao, OrdemServicoResponse } from '../../services/ordensServico.service';
import { pode } from '../../services/permissoes.service';
import { hojeInputDate, somarDias } from '../../utils/formatters';
import { FiltrosOs } from './components/FiltrosOs';
import { GanttOs } from './components/GanttOs';
import { OsDetalhesModal } from './components/OsDetalhesModal';
import { useCatalogosVisao } from './hooks/useCatalogosVisao';
import { FILTROS_VAZIOS, FiltrosVisao, filtrosParaApi, vencidaAberta } from './os.visao';

interface LinhaDoTempoOsProps {
    onNavigate?: (view: string) => void;
}

/** Período inicial: duas semanas para trás e dois meses para a frente */
const periodoInicial = () => ({ de: somarDias(hojeInputDate(), -14), ate: somarDias(hojeInputDate(), 60) });

/** Linha do tempo por usuário, cruzando projetos: as OS em que ele é responsável ou revisor, num Gantt por projeto */
export const LinhaDoTempoOs: React.FC<LinhaDoTempoOsProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const { situacoes, tags, usuarios } = useCatalogosVisao();
    const [filtros, setFiltros] = useState<FiltrosVisao>(() => ({ ...FILTROS_VAZIOS, usuarioId: user?.id ?? '', ...periodoInicial() }));
    const [ordens, setOrdens] = useState<OrdemServicoResponse[]>([]);
    const [total, setTotal] = useState(0);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [osDetalhes, setOsDetalhes] = useState<OrdemServicoResponse | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErro(null);
        try {
            const resultado = await osBuscarParaVisao(filtrosParaApi(filtros));
            setOrdens(resultado.ordensDeServico);
            setTotal(resultado.total);
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
        } finally {
            setCarregando(false);
        }
    }, [filtros]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const nomeUsuario = filtros.usuarioId
        ? (filtros.usuarioId === user?.id ? 'Você' : usuarios.find(u => u.id === filtros.usuarioId)?.username ?? 'Usuário')
        : 'Toda a equipe';
    const vencidas = ordens.filter(vencidaAberta).length;
    const projetos = new Set(ordens.map(os => os.projeto?.id ?? 0)).size;

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando a linha do tempo...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar as OS</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (ordens.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🗓️</div>
                    <h3>Nenhuma OS no período</h3>
                    <p>Amplie o período ou limpe os filtros de situação e tags.</p>
                </div>
            );
        }
        return (
            <>
                {total > ordens.length && (
                    <p className="cliente-busca-dica">
                        Mostrando as {ordens.length} primeiras de {total} OS (limite de {LIMITE_VISOES}). Estreite o período ou os filtros.
                    </p>
                )}
                <GanttOs ordens={ordens} agruparPorProjeto de={filtros.de || undefined} ate={filtros.ate || undefined} onAbrir={setOsDetalhes} />
            </>
        );
    };

    return (
        <MainLayout currentView="linha-do-tempo" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1500px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Linha do Tempo</span>
                        <h1 className="welcome-title">Linha do Tempo</h1>
                        <p className="welcome-subtitle">
                            {nomeUsuario}: {ordens.length} OS em {projetos} projeto{projetos === 1 ? '' : 's'}
                            {vencidas > 0 && <> · <strong className="texto-alerta">{vencidas} com prazo vencido</strong></>}
                        </p>
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" onClick={carregar} disabled={carregando} className="vital-btn vital-btn-secondary">🔄 Atualizar</button>
                    </div>
                </header>

                <FiltrosOs
                    valor={filtros}
                    onMudar={setFiltros}
                    situacoes={situacoes}
                    tags={tags}
                    usuarios={usuarios}
                    periodo
                    manterAoLimpar={{ usuarioId: filtros.usuarioId, ...periodoInicial() }}
                />

                <div className="dashboard-panel-card cliente-tabela-card">{renderConteudo()}</div>

                {osDetalhes && (
                    <OsDetalhesModal
                        os={osDetalhes}
                        onFechar={() => setOsDetalhes(null)}
                        onAlterada={carregar}
                        onEditar={pode(user, 'OS', 'editar') ? os => onNavigate?.(montarCaminho('editar-os', { id: os.id })) : undefined}
                    />
                )}
            </div>
        </MainLayout>
    );
};

export default LinhaDoTempoOs;
