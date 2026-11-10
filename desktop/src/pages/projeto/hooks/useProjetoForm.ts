import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../services/auth.context';
import {
    ISituacao,
    ITipoServicoResumo,
    IUsuarioResumo,
    situacoesListar,
    tiposServicoListar,
    usuariosListar,
} from '../../../services/catalogos.service';
import { projetoAtualizar, projetoBuscarPorId, projetoBuscarSugestao, projetoCadastrar } from '../../../services/projetos.service';
import { formDaSugestao, novaOrdem, OrdemForm, paraPayload, ProjetoForm, validarProjeto } from '../projeto.form';

export interface CatalogosProjeto {
    usuarios: IUsuarioResumo[];
    situacoes: ISituacao[];
    tiposServico: ITipoServicoResumo[];
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Criação (a partir do contrato assinado, com as OS sugeridas) ou edição (título e observação).
 * Na criação, `contratoId` vem da rota; na edição, `projetoId`.
 */
export function useProjetoForm(contratoId: number | null, projetoId: number | null, onSalvo: (id: number) => void) {
    const { user } = useAuth();
    const criando = projetoId === null;
    const [form, setForm] = useState<ProjetoForm>({ titulo: '', observacao: '', ordens: [] });
    const [catalogos, setCatalogos] = useState<CatalogosProjeto>({ usuarios: [], situacoes: [], tiposServico: [] });
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            if (!criando) {
                const projeto = await projetoBuscarPorId(projetoId);
                setForm({ titulo: projeto.titulo, observacao: projeto.observacao ?? '', ordens: [] });
                return;
            }
            if (contratoId === null) throw new Error('O projeto nasce de um contrato assinado. Abra o contrato e use "Criar projeto".');
            const [sugestao, usuarios, situacoes, tiposServico] = await Promise.all([
                projetoBuscarSugestao(contratoId),
                usuariosListar(),
                situacoesListar(),
                tiposServicoListar(),
            ]);
            // A OS não nasce concluída: só o revisor conclui, a partir da revisão
            setCatalogos({ usuarios, situacoes: situacoes.filter(s => s.categoria.codigo !== 'CONCLUIDA'), tiposServico });
            setForm(formDaSugestao(sugestao, user?.id));
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [criando, contratoId, projetoId, user?.id]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const alterar = (campo: 'titulo' | 'observacao', valor: string) => setForm(atual => ({ ...atual, [campo]: valor }));

    const alterarOrdem = (chave: string, alteracao: Partial<Omit<OrdemForm, 'chave'>>) =>
        setForm(atual => ({ ...atual, ordens: atual.ordens.map(o => (o.chave === chave ? { ...o, ...alteracao } : o)) }));

    const adicionarOrdem = () => setForm(atual => ({ ...atual, ordens: [...atual.ordens, novaOrdem(user?.id)] }));

    const removerOrdem = (chave: string) => setForm(atual => ({ ...atual, ordens: atual.ordens.filter(o => o.chave !== chave) }));

    /** Copia responsável, revisor, situação e datas da primeira OS marcada para as demais marcadas */
    const copiarDaPrimeira = () =>
        setForm(atual => {
            const base = atual.ordens.find(o => o.incluir);
            if (!base) return atual;
            const { responsavelId, revisorId, situacaoId, dataInicio, dataPrazo } = base;
            return {
                ...atual,
                ordens: atual.ordens.map(o => (o.incluir ? { ...o, responsavelId, revisorId, situacaoId, dataInicio, dataPrazo } : o)),
            };
        });

    const submit = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarProjeto(form, criando);
        if (invalido) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const salvo = criando
                ? await projetoCadastrar(paraPayload(form, contratoId as number))
                : await projetoAtualizar(projetoId, { titulo: form.titulo.trim(), observacao: form.observacao.trim() || null });
            onSalvo(salvo.id);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    return {
        criando, form, catalogos, carregando, erroCarregamento, recarregar: carregar, salvando, erro,
        fecharErro: () => setErro(null), alterar, alterarOrdem, adicionarOrdem, removerOrdem, copiarDaPrimeira, submit,
    };
}
