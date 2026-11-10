import { useEffect, useState } from 'react';
import { ISituacao, ITag, IUsuarioResumo, situacoesListar, tagsListar, usuariosListar } from '../../../services/catalogos.service';

/** Situações, tags e usuários para os filtros das visões. Sem um catálogo, o filtro dele só fica vazio */
export function useCatalogosVisao() {
    const [situacoes, setSituacoes] = useState<ISituacao[]>([]);
    const [tags, setTags] = useState<ITag[]>([]);
    const [usuarios, setUsuarios] = useState<IUsuarioResumo[]>([]);

    useEffect(() => {
        situacoesListar().then(setSituacoes).catch(() => setSituacoes([]));
        tagsListar().then(setTags).catch(() => setTags([]));
        usuariosListar().then(setUsuarios).catch(() => setUsuarios([]));
    }, []);

    return { situacoes, tags, usuarios };
}
