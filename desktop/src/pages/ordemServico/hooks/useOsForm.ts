import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../services/auth.context';
import { ApiError } from '../../../services/api';
import { clienteBuscarPorId } from '../../../services/clientes.service';
import {
    ISituacao,
    ITipoServicoResumo,
    IUsuarioResumo,
    situacoesListar,
    tiposServicoListar,
    usuariosListar,
} from '../../../services/catalogos.service';
import {
    osAtualizar,
    osBuscarPorId,
    osCadastrar,
    OrdemServicoResponse,
} from '../../../services/ordensServico.service';
import { linhaDoTempoBuscar, nomeClienteProjeto, projetoBuscarPorId } from '../../../services/projetos.service';
import {
    novoServicoItem,
    osFormInicial,
    OsFormState,
    osParaForm,
    formParaPayload,
    ServicoFormItem,
    validarOsForm,
} from '../os.form';
import { ClienteSelecionado, clienteParaSelecao, descreverImovel, resumoOsParaSelecao } from '../clienteSelecionado';
import { nomeClienteOs } from '../components/OsBadges';

export interface StatusFormulario {
    type: 'success' | 'error' | 'warning';
    message: string;
}

export interface CatalogosOs {
    usuarios: IUsuarioResumo[];
    situacoes: ISituacao[];
    tiposServico: ITipoServicoResumo[];
}

/** Projeto da OS, mostrado no lugar da escolha de cliente: cliente e imóvel vêm do contrato */
export interface ProjetoDaOs {
    id: number;
    titulo: string;
    cliente: string;
    imovel: string;
}

/** Etapa da linha do tempo do projeto que a OS pode escolher (ADR 013) */
export interface EtapaParaOs {
    id: number;
    titulo: string;
    fase: string;
    tipoServicoId: number;
}

interface UseOsFormOpcoes {
    /** Chamado após o cadastro (não na edição), ex.: para navegar até a rota de edição */
    onCriado: (os: OrdemServicoResponse) => void;
    /** Mensagem a exibir ao abrir o formulário (ex.: sucesso vindo do cadastro) */
    mensagemInicial?: string;
    /** OS nova criada a partir de um card da linha do tempo (`?linhaDoTempoId=`) */
    linhaDoTempoId?: number | null;
}

/** Etapas ativas da linha do tempo, pela fase. Sem acesso à linha do tempo, a lista fica vazia */
async function etapasDoProjeto(projetoId: number): Promise<EtapaParaOs[]> {
    try {
        const { itens, fases } = await linhaDoTempoBuscar(projetoId);
        const ordemDaFase = new Map(fases.map((f, i) => [f.id, i]));
        return [...itens]
            .sort((a, b) => (ordemDaFase.get(a.faseId ?? -1) ?? -1) - (ordemDaFase.get(b.faseId ?? -1) ?? -1) || a.ordem - b.ordem)
            .map(i => ({ id: i.id, titulo: i.titulo, fase: i.fase?.nome ?? 'Sem fase', tipoServicoId: i.tipoServicoId }));
    } catch {
        return [];
    }
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Campos escalares editáveis por inputs/selects com `name` */
type CampoSimples = Exclude<keyof OsFormState, 'servicos' | 'clienteId' | 'projetoId' | 'exigeDocumento'>;
const CAMPOS_NUMERICOS: CampoSimples[] = ['situacaoId', 'imovelId', 'linhaDoTempoId'];

/**
 * Estado do formulário de OS.
 * Cadastro: `osId` nulo e `projetoId` da rota. Edição: `osId` da rota.
 */
export function useOsForm(osId: number | null, projetoId: number | null, { onCriado, mensagemInicial, linhaDoTempoId = null }: UseOsFormOpcoes) {
    const { user } = useAuth();
    const [form, setForm] = useState<OsFormState>(() => osFormInicial(user?.id, projetoId, linhaDoTempoId));
    const [etapas, setEtapas] = useState<EtapaParaOs[]>([]);
    const [osAtual, setOsAtual] = useState<OrdemServicoResponse | null>(null);
    const [projeto, setProjeto] = useState<ProjetoDaOs | null>(null);
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [catalogos, setCatalogos] = useState<CatalogosOs>({ usuarios: [], situacoes: [], tiposServico: [] });
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [status, setStatus] = useState<StatusFormulario | null>(
        mensagemInicial ? { type: 'success', message: mensagemInicial } : null
    );
    const [tentativa, setTentativa] = useState(0);

    useEffect(() => {
        let ativo = true;
        setCarregando(true);
        setErroCarregamento(null);

        (async () => {
            try {
                const [usuarios, situacoes, tiposServico] = await Promise.all([
                    usuariosListar(),
                    situacoesListar(),
                    tiposServicoListar(),
                ]);
                if (!ativo) return;

                if (osId === null) {
                    if (projetoId === null) {
                        setErroCarregamento('A Ordem de Serviço nasce num projeto. Abra o projeto e use "+ Nova OS".');
                        return;
                    }
                    const [p, etapasProjeto] = await Promise.all([projetoBuscarPorId(projetoId), etapasDoProjeto(projetoId)]);
                    if (!ativo) return;
                    setEtapas(etapasProjeto);
                    // A OS não nasce concluída: só o revisor conclui, a partir da revisão
                    setCatalogos({ usuarios, situacoes: situacoes.filter(s => s.categoria.codigo !== 'CONCLUIDA'), tiposServico });
                    setProjeto({ id: p.id, titulo: p.titulo, cliente: nomeClienteProjeto(p), imovel: p.contrato.imoveis.map(i => descreverImovel(i.imovel)).join(' · ') });
                    setOsAtual(null);
                    setCliente(null);
                    // Criada a partir de um card: já vem com a etapa, o título e o tipo de serviço dela
                    const etapa = etapasProjeto.find(e => e.id === linhaDoTempoId);
                    const inicial = osFormInicial(user?.id, p.id, etapa?.id ?? null);
                    setForm(etapa
                        ? { ...inicial, titulo: etapa.titulo, servicos: [{ ...inicial.servicos[0], tipoServicoId: etapa.tipoServicoId }] }
                        : inicial);
                    return;
                }

                setCatalogos({ usuarios, situacoes, tiposServico });
                const os = await osBuscarPorId(osId);
                if (!ativo) return;
                setOsAtual(os);
                setForm(osParaForm(os));
                if (os.projeto) {
                    setEtapas(await etapasDoProjeto(os.projeto.id));
                    if (!ativo) return;
                    setProjeto({
                        id: os.projeto.id,
                        titulo: os.projeto.titulo,
                        cliente: nomeClienteOs(os),
                        imovel: os.imovel ? descreverImovel(os.imovel) : 'Sem imóvel',
                    });
                    setCliente(null);
                } else {
                    // OS antiga, sem projeto: o resumo do cliente não traz os imóveis; busca o cadastro completo
                    const clienteCompleto = await clienteBuscarPorId(os.clienteId).catch(() => null);
                    if (!ativo) return;
                    setProjeto(null);
                    setCliente(clienteCompleto ? clienteParaSelecao(clienteCompleto) : resumoOsParaSelecao(os));
                }
            } catch (err) {
                if (!ativo) return;
                setErroCarregamento(err instanceof ApiError && err.statusCode === 404
                    ? (osId !== null ? `Ordem de Serviço #${osId} não encontrada.` : `Projeto nº ${projetoId} não encontrado.`)
                    : mensagemDe(err));
            } finally {
                if (ativo) setCarregando(false);
            }
        })();

        return () => { ativo = false; };
    }, [osId, projetoId, linhaDoTempoId, tentativa]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const name = e.target.name as CampoSimples;
        const { value } = e.target;
        const valor = CAMPOS_NUMERICOS.includes(name) ? (value ? Number(value) : null) : value;
        setForm(prev => ({ ...prev, [name]: valor }));
    };

    /** Só na OS antiga, sem projeto */
    const selecionarCliente = (selecionado: ClienteSelecionado | null) => {
        setCliente(selecionado);
        setForm(prev => ({
            ...prev,
            clienteId: selecionado?.id ?? null,
            // Com um único imóvel, já o seleciona; senão o usuário escolhe
            imovelId: selecionado?.imoveis.length === 1 ? selecionado.imoveis[0].id : null,
        }));
    };

    /** Trava de documento (ADR 014): a tela só libera o campo para o ADMIN */
    const alterarTrava = (exigeDocumento: boolean) => setForm(prev => ({ ...prev, exigeDocumento }));

    const adicionarServico = () => {
        setForm(prev => ({ ...prev, servicos: [...prev.servicos, novoServicoItem()] }));
    };

    const alterarServico = (chave: string, alteracao: Partial<Omit<ServicoFormItem, 'chave' | 'id'>>) => {
        setForm(prev => ({
            ...prev,
            servicos: prev.servicos.map(s => (s.chave === chave ? { ...s, ...alteracao } : s)),
        }));
    };

    const removerServico = (chave: string) => {
        setForm(prev => ({ ...prev, servicos: prev.servicos.filter(s => s.chave !== chave) }));
    };

    const limpar = () => {
        setForm(osFormInicial(user?.id, projeto?.id ?? projetoId, linhaDoTempoId));
        setStatus(null);
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        const modoEdicao = Boolean(osAtual);
        const erroValidacao = validarOsForm(form, modoEdicao);
        if (erroValidacao) {
            setStatus({ type: 'error', message: erroValidacao });
            return;
        }

        setSalvando(true);
        setStatus(null);
        try {
            const payload = formParaPayload(form, modoEdicao);
            if (osAtual) {
                const atualizada = await osAtualizar(osAtual.id, payload);
                setOsAtual(atualizada);
                // Recarrega o form para obter os IDs dos serviços recém-criados
                setForm(osParaForm(atualizada));
                setStatus({ type: 'success', message: `Ordem de Serviço #${atualizada.id} atualizada com sucesso!` });
            } else {
                onCriado(await osCadastrar(payload));
            }
        } catch (err) {
            setStatus({ type: 'error', message: mensagemDe(err) || 'Erro ao processar requisição com o backend.' });
        } finally {
            setSalvando(false);
        }
    };

    return {
        form,
        handleChange,
        osAtual,
        modoEdicao: Boolean(osAtual),
        projeto,
        etapas,
        cliente,
        selecionarCliente,
        catalogos,
        usuarioLogadoId: user?.id,
        carregando,
        erroCarregamento,
        recarregar: () => setTentativa(t => t + 1),
        salvando,
        status,
        fecharStatus: () => setStatus(null),
        alterarTrava,
        adicionarServico,
        alterarServico,
        removerServico,
        submit,
        limpar,
    };
}
