import { useCallback, useEffect, useState } from 'react';
import { ITipoServicoResumo, tiposServicoListar } from '../../../services/catalogos.service';
import { clienteBuscarPorId } from '../../../services/clientes.service';
import {
    contratoAtualizar,
    contratoBuscarPorId,
    contratoCadastrar,
    ContratoResponse,
} from '../../../services/contratos.service';
import { modeloContratoBuscarTodos, ModeloContratoResumo } from '../../../services/modelosContrato.service';
import { formatarCnpj, formatarCpf } from '../../../utils/formatters';
import { ClienteSelecionado, clienteParaSelecao } from '../../ordemServico/clienteSelecionado';
import { ContratoForm, formDoContrato, formInicial, paraPayload, sugerirModelo, validarContrato } from '../contrato.form';

/** Modelos são poucos: o formulário carrega até este limite */
const LIMITE_MODELOS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Resumo do cliente embutido no contrato, se a ficha completa não puder ser carregada */
const clienteDoContrato = ({ cliente, imovel }: ContratoResponse): ClienteSelecionado => ({
    id: cliente.id,
    nome: cliente.pj?.razaoSocial || cliente.pf.nome,
    documento: cliente.pj ? `CNPJ ${formatarCnpj(cliente.pj.cnpj)}` : `CPF ${formatarCpf(cliente.pf.cpf)}`,
    email: cliente.email,
    representante: cliente.pj ? cliente.pf.nome : undefined,
    imoveis: [imovel],
});

/** Estado do formulário de contrato. `id` nulo cadastra; com id, carrega e edita. */
export function useContratoForm(id: number | null, onSalvo: (contratoId: number) => void) {
    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [modelos, setModelos] = useState<ModeloContratoResumo[]>([]);
    const [form, setForm] = useState<ContratoForm>(formInicial);
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [assinado, setAssinado] = useState(false);
    /** Depois que o usuário escolhe o modelo, a marcação de tipos deixa de trocá-lo */
    const [modeloEscolhido, setModeloEscolhido] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            const [listaTipos, { modelos: listaModelos }, contrato] = await Promise.all([
                tiposServicoListar(),
                modeloContratoBuscarTodos(1, LIMITE_MODELOS),
                id === null ? Promise.resolve(null) : contratoBuscarPorId(id),
            ]);
            setTipos(listaTipos);
            setModelos(listaModelos);
            if (contrato) {
                setForm(formDoContrato(contrato));
                setAssinado(contrato.situacao.codigo === 'ASSINADO');
                setModeloEscolhido(true);
                // A ficha do cliente traz todos os imóveis; sem ela, fica só o imóvel do contrato
                const ficha = await clienteBuscarPorId(contrato.clienteId).catch(() => null);
                setCliente(ficha ? clienteParaSelecao(ficha) : clienteDoContrato(contrato));
            }
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [id]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const selecionarCliente = (novo: ClienteSelecionado | null) => {
        setCliente(novo);
        // Imóvel é do cliente (regra 1). Com um imóvel só, já vem marcado.
        const unico = novo?.imoveis.length === 1 ? String(novo.imoveis[0].id) : '';
        setForm(atual => ({ ...atual, imovelId: unico }));
    };

    const alterar = (campo: 'titulo' | 'imovelId' | 'observacao', valor: string) =>
        setForm(atual => ({ ...atual, [campo]: valor }));

    const escolherModelo = (valor: string) => {
        setModeloEscolhido(Boolean(valor));
        setForm(atual => ({ ...atual, modeloContratoId: valor }));
    };

    const alternarTipo = (tipoId: number) =>
        setForm(atual => {
            const tiposServicoIds = atual.tiposServicoIds.includes(tipoId)
                ? atual.tiposServicoIds.filter(t => t !== tipoId)
                : [...atual.tiposServicoIds, tipoId];
            const sugerido = sugerirModelo(tiposServicoIds, modelos);
            return {
                ...atual,
                tiposServicoIds,
                modeloContratoId: modeloEscolhido ? atual.modeloContratoId : sugerido ? String(sugerido.id) : '',
            };
        });

    const submit = async (evento: React.FormEvent) => {
        evento.preventDefault();
        const invalido = validarContrato(form, cliente);
        if (invalido || !cliente) {
            setErro(invalido);
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const payload = paraPayload(form, cliente);
            const salvo = await (id === null ? contratoCadastrar(payload) : contratoAtualizar(id, payload));
            onSalvo(salvo.id);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    return {
        tipos, modelos, form, cliente, assinado, modeloEscolhido, carregando, erroCarregamento, recarregar: carregar,
        salvando, erro, fecharErro: () => setErro(null),
        selecionarCliente, alterar, escolherModelo, alternarTipo, submit,
    };
}
