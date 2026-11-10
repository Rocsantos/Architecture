import React, { useMemo, useState } from 'react';
import { OrdemServicoResponse, progressoChecklist, categoriaDaOs } from '../../../services/ordensServico.service';
import { diasEntre, formatarDataCalendario, hojeInputDate } from '../../../utils/formatters';
import {
    alinharInicio,
    ESCALAS,
    EscalaGantt,
    escalaSugerida,
    faixaDaOs,
    marcasDeMes,
    marcasMenores,
    ordenarPorFaixa,
    periodoDoGantt,
    posicaoDaBarra,
    PX_POR_DIA,
} from '../gantt';
import { vencidaAberta } from '../os.visao';
import { estiloCor } from './OsBadges';

interface GanttOsProps {
    ordens: OrdemServicoResponse[];
    /** Agrupa as linhas por projeto (linha do tempo do usuário) */
    agruparPorProjeto?: boolean;
    /** Período visível (yyyy-mm-dd). Sem ele, vai do menor início ao maior prazo */
    de?: string;
    ate?: string;
    onAbrir: (os: OrdemServicoResponse) => void;
}

interface GrupoGantt {
    chave: string;
    titulo: string | null;
    ordens: OrdemServicoResponse[];
}

function agrupar(ordens: OrdemServicoResponse[], porProjeto: boolean): GrupoGantt[] {
    const ordenadas = ordenarPorFaixa(ordens);
    if (!porProjeto) return [{ chave: 'todas', titulo: null, ordens: ordenadas }];
    const grupos = new Map<string, GrupoGantt>();
    for (const os of ordenadas) {
        const chave = os.projeto ? String(os.projeto.id) : 'sem-projeto';
        const titulo = os.projeto ? `Projeto nº ${os.projeto.id} — ${os.projeto.titulo}` : 'Sem projeto';
        const grupo = grupos.get(chave) ?? { chave, titulo, ordens: [] };
        grupo.ordens.push(os);
        grupos.set(chave, grupo);
    }
    return [...grupos.values()];
}

const descreverOs = (os: OrdemServicoResponse) => {
    const { feitos, total } = progressoChecklist(os);
    const inicio = os.dataInicio ? formatarDataCalendario(os.dataInicio) : 'sem início';
    return [
        `#${os.id} ${os.titulo}`,
        `Situação: ${os.situacao?.nome ?? 'sem situação'}`,
        `Início: ${inicio} · Prazo: ${formatarDataCalendario(os.dataPrazo)}`,
        `Responsável: ${os.responsavel.username} · Revisor: ${os.revisor.username}`,
        total ? `Checklist: ${feitos} de ${total}` : 'Sem checklist',
    ].join('\n');
};

/**
 * Gantt próprio, só leitura (ADR 009): cada OS é uma barra do início ao prazo, na cor da situação.
 * As datas são manuais (regra 5) e mudam no formulário da OS; clicar abre a ficha.
 */
export const GanttOs: React.FC<GanttOsProps> = ({ ordens, agruparPorProjeto = false, de, ate, onAbrir }) => {
    const periodo = useMemo(() => periodoDoGantt(ordens, de, ate), [ordens, de, ate]);
    const [escalaEscolhida, setEscalaEscolhida] = useState<EscalaGantt | null>(null);
    const escala = escalaEscolhida ?? escalaSugerida(diasEntre(periodo.inicio, periodo.fim));
    const px = PX_POR_DIA[escala];

    const inicio = alinharInicio(periodo.inicio, escala);
    const totalDias = diasEntre(inicio, periodo.fim) + 1;
    const largura = totalDias * px;
    const hoje = hojeInputDate();
    const diaDeHoje = diasEntre(inicio, hoje);

    const grupos = useMemo(() => agrupar(ordens, agruparPorProjeto), [ordens, agruparPorProjeto]);
    const meses = marcasDeMes(inicio, totalDias, px);
    const menores = marcasMenores(inicio, totalDias, px, escala);

    const estiloTabela = {
        width: `calc(var(--gantt-rotulo) + ${largura}px)`,
        '--gantt-passo': `${escala === 'dia' ? px : px * 7}px`,
    } as React.CSSProperties;

    return (
        <div className="gantt">
            <div className="gantt-ferramentas">
                <div className="gantt-escalas" role="group" aria-label="Escala do Gantt">
                    {ESCALAS.map(e => (
                        <button
                            key={e.chave}
                            type="button"
                            className={escala === e.chave ? 'is-ativa' : undefined}
                            aria-pressed={escala === e.chave}
                            onClick={() => setEscalaEscolhida(e.chave)}
                        >
                            {e.rotulo}
                        </button>
                    ))}
                </div>
                <span className="gantt-legenda">
                    Barra: início → prazo, na cor da situação · ◆ OS sem data de início · contorno vermelho: prazo vencido · linha vermelha: hoje
                </span>
            </div>

            <div className="gantt-rolagem">
                <div className="gantt-tabela" style={estiloTabela}>
                    <div className="gantt-cabecalho">
                        <div className="gantt-rotulo gantt-canto">Ordem de serviço</div>
                        <div className="gantt-escala" style={{ width: largura }}>
                            <div className="gantt-escala-linha">
                                {meses.map(m => (
                                    <span key={m.esquerda} className="gantt-marca" style={{ left: m.esquerda, width: m.largura }}>{m.rotulo}</span>
                                ))}
                            </div>
                            {menores.length > 0 && (
                                <div className="gantt-escala-linha">
                                    {menores.map(m => (
                                        <span key={m.esquerda} className={`gantt-marca${m.destaque ? ' is-destaque' : ''}`}
                                            style={{ left: m.esquerda, width: m.largura }}>{m.rotulo}</span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {grupos.map(grupo => (
                        <React.Fragment key={grupo.chave}>
                            {grupo.titulo && (
                                <div className="gantt-grupo">
                                    <div className="gantt-rotulo">{grupo.titulo} <span className="cel-sub">({grupo.ordens.length})</span></div>
                                </div>
                            )}
                            {grupo.ordens.map(os => {
                                const faixa = faixaDaOs(os);
                                const posicao = posicaoDaBarra(faixa, inicio, totalDias, px);
                                const { feitos, total } = progressoChecklist(os);
                                const classes = [
                                    'gantt-barra',
                                    faixa.marco && 'is-marco',
                                    vencidaAberta(os) && 'is-vencida',
                                    categoriaDaOs(os) === 'CONCLUIDA' && 'is-concluida',
                                    posicao?.cortadaNoInicio && 'is-cortada-inicio',
                                    posicao?.cortadaNoFim && 'is-cortada-fim',
                                ].filter(Boolean).join(' ');
                                return (
                                    <div key={os.id} className="gantt-linha">
                                        <button type="button" className="gantt-rotulo gantt-rotulo-os" onClick={() => onAbrir(os)} title={descreverOs(os)}>
                                            <span className="cel-principal">#{os.id} {os.titulo}</span>
                                            <span className="cel-sub">{os.responsavel.username} · rev. {os.revisor.username}</span>
                                        </button>
                                        <div className="gantt-trilha" style={{ width: largura }}>
                                            {posicao && (
                                                <button
                                                    type="button"
                                                    className={classes}
                                                    style={{
                                                        // O marco (◆, 14px) fica centrado no dia do prazo
                                                        left: faixa.marco ? posicao.esquerda + px / 2 - 7 : posicao.esquerda,
                                                        width: faixa.marco ? undefined : posicao.largura,
                                                        ...estiloCor('--barra-cor', os.situacao?.cor),
                                                    }}
                                                    onClick={() => onAbrir(os)}
                                                    title={descreverOs(os)}
                                                    aria-label={`OS #${os.id} ${os.titulo}`}
                                                >
                                                    {!faixa.marco && <span className="gantt-barra-texto">{os.titulo}</span>}
                                                    {!faixa.marco && total > 0 && (
                                                        <span className="gantt-barra-progresso" style={{ width: `${(feitos / total) * 100}%` }} />
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </React.Fragment>
                    ))}

                    {diaDeHoje >= 0 && diaDeHoje < totalDias && (
                        <div className="gantt-hoje" style={{ left: `calc(var(--gantt-rotulo) + ${diaDeHoje * px + px / 2}px)` }} aria-hidden="true" />
                    )}
                </div>
            </div>
        </div>
    );
};
