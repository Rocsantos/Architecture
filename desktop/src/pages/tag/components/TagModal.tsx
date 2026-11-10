import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import type { ITag } from '../../../services/catalogos.service';
import { tagAtualizar, tagCadastrar } from '../../../services/tags.service';
import { TagBadge } from '../../ordemServico/components/OsBadges';

interface TagModalProps {
    /** Nula cadastra uma tag nova */
    tag: ITag | null;
    onFechar: () => void;
    onSalva: () => void;
}

const LIMITE_NOME = 100;
const COR_PADRAO = '#64748b';

export const TagModal: React.FC<TagModalProps> = ({ tag, onFechar, onSalva }) => {
    const [nome, setNome] = useState(tag?.nome ?? '');
    const [cor, setCor] = useState(tag?.cor ?? COR_PADRAO);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const salvar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        if (!nome.trim()) {
            setErro('Informe o nome da tag.');
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const dados = { nome: nome.trim(), cor };
            await (tag ? tagAtualizar(tag.id, dados) : tagCadastrar(dados));
            onSalva();
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo={tag ? 'Editar tag' : 'Nova tag'}
            larguraMaxima="480px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" form="form-tag" className="vital-btn vital-btn-primary" disabled={salvando}>
                        {salvando ? 'Salvando...' : 'Salvar tag'}
                    </button>
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <form id="form-tag" onSubmit={salvar} className="form-grid">
                <CampoTexto
                    label="Nome *"
                    value={nome}
                    maxLength={LIMITE_NOME}
                    placeholder="Ex: URGENTE"
                    onChange={e => setNome(e.target.value)}
                    autoFocus
                />
                <div className="form-group">
                    <label className="form-label" htmlFor="tag-cor">Cor</label>
                    <div className="tag-cor-campo">
                        <input id="tag-cor" type="color" className="tag-cor-seletor" value={cor} onChange={e => setCor(e.target.value)} />
                        <TagBadge tag={{ id: tag?.id ?? 0, nome: nome.trim() || 'Prévia', cor }} />
                    </div>
                </div>
            </form>
        </Modal>
    );
};
