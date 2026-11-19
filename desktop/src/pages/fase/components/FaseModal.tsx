import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { faseAtualizar, faseCadastrar, IFase } from '../../../services/fases.service';

interface FaseModalProps {
    /** Nula cadastra uma fase nova, depois da última coluna */
    fase: IFase | null;
    onFechar: () => void;
    onSalva: () => void;
}

const LIMITE_NOME = 63;

/** Nome e posição de uma fase (coluna do fluxograma) */
export const FaseModal: React.FC<FaseModalProps> = ({ fase, onFechar, onSalva }) => {
    const [nome, setNome] = useState(fase?.nome ?? '');
    const [ordem, setOrdem] = useState(fase ? String(fase.ordem) : '');
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const salvar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        if (!nome.trim()) return setErro('Informe o nome da fase.');
        if (ordem && !/^\d+$/.test(ordem)) return setErro('A posição é um número inteiro.');
        setSalvando(true);
        setErro(null);
        try {
            const dados = { nome: nome.trim(), ...(ordem && { ordem: Number(ordem) }) };
            await (fase ? faseAtualizar(fase.id, dados) : faseCadastrar(dados));
            onSalva();
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo={fase ? 'Editar fase' : 'Nova fase'}
            larguraMaxima="480px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" form="form-fase" className="vital-btn vital-btn-primary" disabled={salvando}>
                        {salvando ? 'Salvando...' : 'Salvar fase'}
                    </button>
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <form id="form-fase" onSubmit={salvar} className="form-grid">
                <CampoTexto
                    label="Nome *"
                    value={nome}
                    maxLength={LIMITE_NOME}
                    placeholder="Ex: Anteprojeto"
                    onChange={e => setNome(e.target.value)}
                    autoFocus
                />
                <CampoTexto
                    label="Posição da coluna"
                    inputMode="numeric"
                    value={ordem}
                    placeholder={fase ? undefined : 'Depois da última'}
                    onChange={e => setOrdem(e.target.value)}
                />
            </form>
            <p className="cel-sub">A fase é uma coluna do fluxograma, usada por todos os tipos de serviço.</p>
        </Modal>
    );
};
