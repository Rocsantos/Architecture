import { useCallback, useEffect, useState } from 'react';
import { ITipoServicoResumo, tiposServicoListar } from '../../../services/catalogos.service';
import { clienteBuscarPorId } from '../../../services/clientes.service';
import {
    contratoAtualizar,
    contratoBuscarPorId,
    contratoCadastrar,
    ContratoResponse,
} from '../../../services/contratos.service';
import { imovelVincularCliente } from '../../../services/imoveis.service';
import { modeloContratoBuscarTodos, ModeloContratoResumo } from '../../../services/modelosContrato.service';
import type { ContextoClienteImovel, ResultadoImovelModal } from '../../imovel/imovel.form';
import { salvarImovel } from '../../imovel/imovel.salvar';
import { ClienteSelecionado, clienteParaSelecao, resumoParaSelecao } from '../../ordemServico/clienteSelecionado';
import { alternarFilho as marcarFilho, alternarPai as marcarPai, montarArvoreTipos, type NoTipo } from '../contrato.arvore';
import { ContratoForm, formDoContrato, formInicial, paraPayload, sugerirModelo, validarContrato } from '../contrato.form';

/** Modelos são poucos: o formulário carrega até este limite */
const LIMITE_MODELOS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Resumo do cliente embutido no contrato, se a ficha completa não puder ser carregada */
const clienteDoContrato = ({ cliente, imovel }: ContratoResponse): ClienteSelecionado => resumoParaSelecao(cliente, [imovel]);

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
    /** Imóvel salvo pela modal, mas com documentos que não foram arquivados */
    const [aviso, setAviso] = useState<string | null>(null);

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
        // Cliente só PJ com uma empresa: ela é a contratante (ADR 010)
        const empresa = novo && !novo.pessoaFisica && novo.empresas.length === 1 ? String(novo.empresas[0].id) : '';
        setForm(atual => ({ ...atual, imovelId: unico, pjId: empresa }));
    };

    const alterar = (campo: 'titulo' | 'imovelId' | 'pjId' | 'observacao', valor: string) =>
        setForm(atual => ({ ...atual, [campo]: valor }));

    const escolherModelo = (valor: string) => {
        setModeloEscolhido(Boolean(valor));
        setForm(atual => ({ ...atual, modeloContratoId: valor }));
    };

    /** Checklist em árvore (ADR 012): cada pai com os filhos ativos */
    const arvore = montarArvoreTipos(tipos);

    /** Troca os tipos marcados e, enquanto o usuário não escolheu o modelo, o modelo sugerido */
    const marcarTipos = (mudar: (marcados: number[]) => number[]) =>
        setForm(atual => {
            const tiposServicoIds = mudar(atual.tiposServicoIds);
            const sugerido = sugerirModelo(tiposServicoIds, modelos);
            return {
                ...atual,
                tiposServicoIds,
                modeloContratoId: modeloEscolhido ? atual.modeloContratoId : sugerido ? String(sugerido.id) : '',
            };
        });

    /** PF e empresas do cliente escolhido, para a modal de imóvel oferecer o cliente como proprietário */
    const contextoImovel: ContextoClienteImovel | null = cliente && {
        pessoaFisica: cliente.pessoaFisica,
        empresas: cliente.empresas.map(e => ({ id: e.id, cnpj: e.cnpj, razaoSocial: e.razaoSocial })),
    };

    /**
     * Grava na hora o imóvel da modal (novo ou já cadastrado de outro cliente), recarrega os imóveis do cliente
     * e marca o imóvel no contrato. O erro lançado aparece na modal.
     */
    const cadastrarImovel = async (resultado: ResultadoImovelModal) => {
        if (!cliente) return;
        let imovelId: number;
        if (resultado.tipo === 'vincular') {
            await imovelVincularCliente(resultado.imovel.id, cliente.id);
            imovelId = resultado.imovel.id;
        } else {
            const salvo = await salvarImovel({ form: resultado.form, documentos: resultado.documentos }, {
                id: cliente.id,
                nome: cliente.nome,
                ids: { pfId: cliente.pessoaFisica?.id ?? null, empresas: cliente.empresas.map(e => ({ id: e.id, cnpj: e.cnpj })) },
            });
            imovelId = salvo.imovel.id;
            setAviso(salvo.avisos.length ? `Imóvel salvo, mas: ${salvo.avisos.join('; ')}` : null);
        }
        const ficha = await clienteBuscarPorId(cliente.id).catch(() => null);
        if (ficha) setCliente(clienteParaSelecao(ficha));
        setForm(atual => ({ ...atual, imovelId: String(imovelId) }));
    };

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
        salvando, erro, fecharErro: () => setErro(null), aviso, fecharAviso: () => setAviso(null),
        selecionarCliente, alterar, escolherModelo, contextoImovel, cadastrarImovel, submit, arvore,
        alternarPai: (no: NoTipo) => marcarTipos(marcados => marcarPai(marcados, no, arvore)),
        alternarFilho: (id: number) => marcarTipos(marcados => marcarFilho(marcados, id)),
    };
}
