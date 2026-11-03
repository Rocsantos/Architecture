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
    osAtualiza,
    osBuscarPorId,
    osCadastrar,
    OrdemServicoResponse,
} from '../../../services/ordensServico.service';
import {
    novoServicoItem,
    osFormInicial,
    OsFormState,
    osParaForm,
    formParaPayload,
    ServicoFormItem,
    validarOsForm,
} from '../os.form';
import { ClienteSelecionado, clienteParaSelecao, resumoOsParaSelecao } from '../clienteSelecionado';

export interface StatusFormulario {
    type: 'success' | 'error' | 'warning';
    message: string;
}

export interface CatalogosOs {
    usuarios: IUsuarioResumo[];
    situacoes: ISituacao[];
    tiposServico: ITipoServicoResumo[];
}

interface UseOsFormOpcoes {
    /** Chamado após o cadastro (não na edição), ex.: para navegar até a rota de edição */
    onCriado: (os: OrdemServicoResponse) => void;
    /** Mensagem a exibir ao abrir o formulário (ex.: sucesso vindo do cadastro) */
    mensagemInicial?: string;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Campos escalares editáveis por inputs/selects com `name` */
type CampoSimples = Exclude<keyof OsFormState, 'servicos' | 'clienteId'>;
const CAMPOS_NUMERICOS: CampoSimples[] = ['situacaoId', 'imovelId'];

export function useOsForm(osId: number | null, { onCriado, mensagemInicial }: UseOsFormOpcoes) {
    const { user } = useAuth();
    const [form, setForm] = useState<OsFormState>(() => osFormInicial(user?.id));
    const [osAtual, setOsAtual] = useState<OrdemServicoResponse | null>(null);
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [catalogos, setCatalogos] = useState<CatalogosOs>({ usuarios: [], situacoes: [], tiposServico: [] });
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [status, setStatus] = useState<StatusFormulario | null>(
        mensagemInicial ? { type: 'success', message: mensagemInicial } : null
    );
    const [tentativa, setTentativa] = useState(0);

    // Carrega catálogos e, na edição, a OS e o cliente (com seus imóveis)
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
                setCatalogos({ usuarios, situacoes, tiposServico });

                if (osId === null) {
                    setOsAtual(null);
                    setCliente(null);
                    setForm(osFormInicial(user?.id));
                    return;
                }

                const os = await osBuscarPorId(osId);
                // O resumo do cliente na OS não traz os imóveis; busca o cadastro completo
                const clienteCompleto = await clienteBuscarPorId(os.clienteId).catch(() => null);
                if (!ativo) return;
                setOsAtual(os);
                setForm(osParaForm(os));
                setCliente(clienteCompleto ? clienteParaSelecao(clienteCompleto) : resumoOsParaSelecao(os));
            } catch (err) {
                if (!ativo) return;
                setErroCarregamento(err instanceof ApiError && err.statusCode === 404 && osId !== null
                    ? `Ordem de Serviço #${osId} não encontrada.`
                    : mensagemDe(err));
            } finally {
                if (ativo) setCarregando(false);
            }
        })();

        return () => { ativo = false; };
    }, [osId, tentativa]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const name = e.target.name as CampoSimples;
        const { value } = e.target;
        const valor = CAMPOS_NUMERICOS.includes(name) ? (value ? Number(value) : null) : value;
        setForm(prev => ({ ...prev, [name]: valor }));
    };

    const selecionarCliente = (selecionado: ClienteSelecionado | null) => {
        setCliente(selecionado);
        setForm(prev => ({
            ...prev,
            clienteId: selecionado?.id ?? null,
            // Com um único imóvel, já o seleciona; senão o usuário escolhe
            imovelId: selecionado?.imoveis.length === 1 ? selecionado.imoveis[0].id : null,
        }));
    };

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
        setCliente(null);
        setForm(osFormInicial(user?.id));
        setStatus(null);
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        const erroValidacao = validarOsForm(form, Boolean(osAtual));
        if (erroValidacao) {
            setStatus({ type: 'error', message: erroValidacao });
            return;
        }

        setSalvando(true);
        setStatus(null);
        try {
            const payload = formParaPayload(form);
            if (osAtual) {
                const atualizada = await osAtualiza(osAtual.id, payload);
                setOsAtual(atualizada);
                // Recarrega o form para obter os IDs dos serviços recém-criados
                setForm(osParaForm(atualizada));
                setStatus({ type: 'success', message: `Ordem de Serviço #${atualizada.id} atualizada com sucesso!` });
            } else {
                onCriado(await osCadastrar(payload));
            }
        } catch (err) {
            console.error('Erro ao salvar Ordem de Serviço:', err);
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
        adicionarServico,
        alterarServico,
        removerServico,
        submit,
        limpar,
    };
}
