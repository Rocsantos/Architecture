import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoSelect, CampoTextarea, CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { etapaAtualizar, etapaCadastrar, EtapaResponse } from '../../../services/etapas.service';
import type { IFase } from '../../../services/fases.service';

interface EtapaModalProps {
    /** O tipo do template e, com os associados à mostra, os filhos dele */
    tipos: { id: number; titulo: string }[];
    fases: IFase[];
    /** Nula cadastra uma etapa nova, no fim da coluna da fase */
    etapa: EtapaResponse | null;
    onFechar: () => void;
    onSalva: () => void;
    /** Sem ele, o botão de desativar não aparece */
    onDesativar?: (etapa: EtapaResponse) => void;
}

const LIMITE_TITULO = 100;
const LIMITE_DESCRICAO = 255;

/** Etapa do template (ADR 013): título, descrição, tipo de serviço e fase (coluna) */
export const EtapaModal: React.FC<EtapaModalProps> = ({ tipos, fases, etapa, onFechar, onSalva, onDesativar }) => {
    const ativas = fases.filter(f => f.ativo);
    const [titulo, setTitulo] = useState(etapa?.titulo ?? '');
    const [descricao, setDescricao] = useState(etapa?.descricao ?? '');
    const [tipoServicoId, setTipoServicoId] = useState(String(etapa?.tipoServicoId ?? tipos[0]?.id ?? ''));
    const [faseId, setFaseId] = useState(String(etapa?.faseId ?? ativas[0]?.id ?? ''));
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const salvar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        if (!titulo.trim()) return setErro('Informe o título da etapa.');
        if (!faseId) return setErro('Escolha a fase da etapa.');
        setSalvando(true);
        setErro(null);
        try {
            const dados = {
                tipoServicoId: Number(tipoServicoId),
                faseId: Number(faseId),
                titulo: titulo.trim(),
                descricao: descricao.trim() || null,
            };
            await (etapa ? etapaAtualizar(etapa.id, dados) : etapaCadastrar(dados));
            onSalva();
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo={etapa ? 'Editar etapa' : 'Nova etapa'}
            larguraMaxima="560px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    {etapa && onDesativar && (
                        <button type="button" className="vital-btn vital-btn-danger-soft" onClick={() => onDesativar(etapa)} disabled={salvando}>
                            Desativar
                        </button>
                    )}
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" form="form-etapa" className="vital-btn vital-btn-primary" disabled={salvando}>
                        {salvando ? 'Salvando...' : 'Salvar etapa'}
                    </button>
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <form id="form-etapa" onSubmit={salvar} className="form-grid">
                <CampoTexto
                    label="Título *"
                    largo
                    value={titulo}
                    maxLength={LIMITE_TITULO}
                    placeholder="Ex: Estudo preliminar"
                    onChange={e => setTitulo(e.target.value)}
                    autoFocus
                />
                <CampoSelect
                    label="Fase (coluna) *"
                    value={faseId}
                    onChange={e => setFaseId(e.target.value)}
                    opcoes={[{ value: '', label: 'Selecione...' }, ...ativas.map(f => ({ value: f.id, label: f.nome }))]}
                />
                <CampoSelect
                    label="Tipo de serviço *"
                    value={tipoServicoId}
                    onChange={e => setTipoServicoId(e.target.value)}
                    disabled={tipos.length <= 1}
                    opcoes={tipos.map(t => ({ value: t.id, label: t.titulo }))}
                />
                <CampoTextarea
                    label="Descrição"
                    largo
                    value={descricao}
                    maxLength={LIMITE_DESCRICAO}
                    onChange={e => setDescricao(e.target.value)}
                />
            </form>
            <p className="cel-sub">
                {etapa
                    ? 'Trocar a fase leva a etapa para o fim da coluna nova. Projetos já criados não mudam.'
                    : 'A etapa entra no fim da coluna da fase. Ela vai para os projetos assinados daqui em diante.'}
            </p>
        </Modal>
    );
};
