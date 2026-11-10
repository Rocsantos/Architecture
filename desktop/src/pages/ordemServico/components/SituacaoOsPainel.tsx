import React, { useMemo, useState } from 'react';
import { CampoSelect, CampoTextarea } from '../../../components/ui/form/Campos';
import type { ISituacao } from '../../../services/catalogos.service';
import { categoriaDaOs, osAlterarSituacao, OrdemServicoResponse } from '../../../services/ordensServico.service';
import { formatarDataBR } from '../../../utils/formatters';
import { exigeRessalva, situacoesPermitidas } from '../os.situacao';
import { SituacaoBadge } from './OsBadges';

interface SituacaoOsPainelProps {
    os: OrdemServicoResponse;
    situacoes: ISituacao[];
    usuarioId: string | undefined;
    /** Responsável, revisor ou quem tem Editar em OS */
    podeAlterar: boolean;
    onAlterada: () => void;
    onErro: (mensagem: string) => void;
}

const LIMITE_RESSALVA = 500;

/** Mudança de situação com a regra do revisor (regra 7) e o histórico com as ressalvas */
export const SituacaoOsPainel: React.FC<SituacaoOsPainelProps> = ({ os, situacoes, usuarioId, podeAlterar, onAlterada, onErro }) => {
    const [destinoId, setDestinoId] = useState('');
    const [ressalva, setRessalva] = useState('');
    const [salvando, setSalvando] = useState(false);

    const opcoes = useMemo(() => situacoesPermitidas(os, situacoes, usuarioId), [os, situacoes, usuarioId]);
    const destino = opcoes.find(s => String(s.id) === destinoId);
    const pedeRessalva = exigeRessalva(os, destino);
    const revisor = usuarioId === os.revisorId;
    const atual = categoriaDaOs(os);

    const aplicar = async () => {
        if (!destino) return;
        if (pedeRessalva && !ressalva.trim()) {
            onErro('Escreva a ressalva ao devolver a OS para Em andamento.');
            return;
        }
        setSalvando(true);
        try {
            await osAlterarSituacao(os.id, destino.id, ressalva);
            setDestinoId('');
            setRessalva('');
            onAlterada();
        } catch (err) {
            onErro(err instanceof Error ? err.message : String(err));
        } finally {
            setSalvando(false);
        }
    };

    const dica = atual === 'EM_REVISAO'
        ? (revisor ? 'Você é o revisor: conclua a OS ou devolva para Em andamento com uma ressalva.' : `Aguardando o revisor (${os.revisor.username}).`)
        : atual === 'CONCLUIDA'
            ? (revisor ? 'Só você, como revisor, pode reabrir esta OS.' : 'OS concluída. Só o revisor pode reabri-la.')
            : `Para concluir, mande para revisão. Só o revisor (${os.revisor.username}) conclui.`;

    return (
        <>
            <div className="ficha-grid">
                <div><strong>Atual:</strong> <SituacaoBadge situacao={os.situacao} /></div>
                <div className="cel-sub">{os.situacao ? os.situacao.categoria.nome : 'Sem categoria'}</div>
            </div>
            <p className="cel-sub" style={{ margin: '0.5rem 0' }}>{dica}</p>

            {podeAlterar && opcoes.length > 0 && (
                <div className="form-grid situacao-os-form">
                    <CampoSelect
                        label="Mudar para"
                        value={destinoId}
                        onChange={e => setDestinoId(e.target.value)}
                        disabled={salvando}
                        opcoes={[
                            { value: '', label: 'Selecione...' },
                            ...opcoes.map(s => ({ value: s.id, label: `${s.nome} (${s.categoria.nome})` })),
                        ]}
                    />
                    <div className="situacao-os-acao">
                        <button type="button" className="vital-btn vital-btn-primary" onClick={aplicar} disabled={!destino || salvando}>
                            {salvando ? 'Salvando...' : destino?.categoria.codigo === 'CONCLUIDA' ? '✓ Concluir' : 'Mudar situação'}
                        </button>
                    </div>
                    {(pedeRessalva || (destino && atual === 'EM_REVISAO')) && (
                        <CampoTextarea
                            label={pedeRessalva ? 'Ressalva *' : 'Ressalva (opcional)'}
                            largo
                            maxLength={LIMITE_RESSALVA}
                            value={ressalva}
                            placeholder="O que precisa ser corrigido antes de nova revisão"
                            onChange={e => setRessalva(e.target.value)}
                            disabled={salvando}
                        />
                    )}
                </div>
            )}
            {!podeAlterar && <p className="cel-sub">Só o responsável, o revisor ou quem pode editar OS muda a situação.</p>}

            {os.historicoSituacao && os.historicoSituacao.length > 0 && (
                <ol className="linha-tempo historico-situacao">
                    {os.historicoSituacao.map(h => (
                        <li key={h.id} className={h.ressalva ? 'tem-ressalva' : undefined}>
                            <div className="cel-texto">
                                {h.situacaoAnterior?.nome ?? 'Sem situação'} → <strong>{h.situacaoNova.nome}</strong>
                            </div>
                            <div className="cel-sub">{h.usuario.username} · {formatarDataBR(h.criadoEm)}</div>
                            {h.ressalva && <div className="historico-ressalva">“{h.ressalva}”</div>}
                        </li>
                    ))}
                </ol>
            )}
        </>
    );
};
