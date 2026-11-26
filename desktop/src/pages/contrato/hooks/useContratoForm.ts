import { useCallback, useEffect, useState } from 'react';
import { briefingBuscarContrato, type SugestaoContrato } from '../../../services/briefings.service';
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
import {
    ContratoForm,
    formDoContrato,
    formInicial,
    paraPayload,
    sugerirModelo,
    tiposMarcados,
    validarContrato,
} from '../contrato.form';

/** Modelos são poucos: o formulário carrega até este limite */
const LIMITE_MODELOS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Resumo do cliente embutido no contrato, se a ficha completa não puder ser carregada */
const clienteDoContrato = ({ cliente, imoveis }: ContratoResponse): ClienteSelecionado => resumoParaSelecao(cliente, imoveis.map(i => i.imovel));

/** Empresa contratante sugerida: a única empresa de um cliente só PJ (ADR 010) */
const empresaSugerida = (cliente: ClienteSelecionado | null) =>
    cliente && !cliente.pessoaFisica && cliente.empresas.length === 1 ? String(cliente.empresas[0].id) : '';

/**
 * Estado do formulário de contrato. `id` nulo cadastra; com id, carrega e edita.
 * `briefingId` (só no cadastro): o contrato nasce do briefing, com o cliente, os imóveis e os serviços dele (ADR 016).
 */
export function useContratoForm(id: number | null, briefingId: number | null, onSalvo: (contratoId: number) => void) {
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
    /** Briefing de onde o contrato nasce, com os imóveis que ainda não viraram imóvel do cadastro */
    const [origem, setOrigem] = useState<SugestaoContrato | null>(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErroCarregamento(null);
        try {
            const [listaTipos, { modelos: listaModelos }, contrato, sugestao] = await Promise.all([
                tiposServicoListar(),
                modeloContratoBuscarTodos(1, LIMITE_MODELOS),
                id === null ? Promise.resolve(null) : contratoBuscarPorId(id),
                id === null && briefingId ? briefingBuscarContrato(briefingId) : Promise.resolve(null),
            ]);
            setTipos(listaTipos);
            setModelos(listaModelos);
            if (contrato) {
                setForm(formDoContrato(contrato));
                setAssinado(contrato.situacao.codigo === 'ASSINADO');
                setModeloEscolhido(true);
                // A ficha do cliente traz todos os imóveis; sem ela, ficam só os imóveis do contrato
                const ficha = await clienteBuscarPorId(contrato.clienteId).catch(() => null);
                setCliente(ficha ? clienteParaSelecao(ficha) : clienteDoContrato(contrato));
            }
            if (sugestao) {
                const selecionado = clienteParaSelecao(await clienteBuscarPorId(sugestao.clienteId));
                const imoveis = sugestao.imoveis.map(i => ({ imovelId: i.imovelId, tiposServicoIds: i.tipoServicoIds }));
                const modelo = sugerirModelo(tiposMarcados({ imoveis }), listaModelos);
                setCliente(selecionado);
                setForm({
                    ...formInicial(),
                    titulo: sugestao.titulo,
                    imoveis,
                    briefingId: sugestao.briefingId,
                    pjId: empresaSugerida(selecionado),
                    modeloContratoId: modelo ? String(modelo.id) : '',
                });
                setOrigem(sugestao);
            }
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [id, briefingId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    /** Muda os imóveis e, enquanto o usuário não escolheu o modelo, o modelo sugerido pelos tipos marcados */
    const mudarImoveis = (mudar: (imoveis: ContratoForm['imoveis']) => ContratoForm['imoveis']) =>
        setForm(atual => {
            const imoveis = mudar(atual.imoveis);
            const sugerido = sugerirModelo(tiposMarcados({ imoveis }), modelos);
            return {
                ...atual,
                imoveis,
                modeloContratoId: modeloEscolhido ? atual.modeloContratoId : sugerido ? String(sugerido.id) : '',
            };
        });

    const selecionarCliente = (novo: ClienteSelecionado | null) => {
        setCliente(novo);
        // Imóvel é do cliente (regra 1). Com um imóvel só, já vem marcado.
        const unico = novo?.imoveis.length === 1 ? [{ imovelId: novo.imoveis[0].id, tiposServicoIds: [] }] : [];
        // Trocar o cliente desfaz a ligação com o briefing, que é do cliente anterior
        setForm(atual => ({ ...atual, imoveis: unico, pjId: empresaSugerida(novo), briefingId: null }));
        setOrigem(null);
    };

    const alterar = (campo: 'titulo' | 'pjId' | 'observacao', valor: string) =>
        setForm(atual => ({ ...atual, [campo]: valor }));

    const escolherModelo = (valor: string) => {
        setModeloEscolhido(Boolean(valor));
        setForm(atual => ({ ...atual, modeloContratoId: valor }));
    };

    /** Marca ou desmarca o imóvel no contrato (ADR 016). O marcado entra no fim da lista */
    const alternarImovel = (imovelId: number) =>
        mudarImoveis(imoveis => (imoveis.some(i => i.imovelId === imovelId)
            ? imoveis.filter(i => i.imovelId !== imovelId)
            : [...imoveis, { imovelId, tiposServicoIds: [] }]));

    /** Sobe ou desce o imóvel na ordem do contrato: o primeiro é o dos campos {{imovel.*}} */
    const moverImovel = (imovelId: number, passo: -1 | 1) =>
        mudarImoveis(imoveis => {
            const de = imoveis.findIndex(i => i.imovelId === imovelId);
            const para = de + passo;
            if (de < 0 || para < 0 || para >= imoveis.length) return imoveis;
            const nova = [...imoveis];
            [nova[de], nova[para]] = [nova[para], nova[de]];
            return nova;
        });

    /** Os mesmos serviços do primeiro imóvel */
    const copiarServicos = (imovelId: number) =>
        mudarImoveis(imoveis => imoveis.map(i => (i.imovelId === imovelId ? { ...i, tiposServicoIds: [...(imoveis[0]?.tiposServicoIds ?? [])] } : i)));

    /** Checklist em árvore (ADR 012): cada pai com os filhos ativos */
    const arvore = montarArvoreTipos(tipos);

    const marcarTipos = (imovelId: number, mudar: (marcados: number[]) => number[]) =>
        mudarImoveis(imoveis => imoveis.map(i => (i.imovelId === imovelId ? { ...i, tiposServicoIds: mudar(i.tiposServicoIds) } : i)));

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
        mudarImoveis(imoveis => (imoveis.some(i => i.imovelId === imovelId) ? imoveis : [...imoveis, { imovelId, tiposServicoIds: [] }]));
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
        salvando, erro, fecharErro: () => setErro(null), aviso, fecharAviso: () => setAviso(null), origem,
        selecionarCliente, alterar, escolherModelo, contextoImovel, cadastrarImovel, submit, arvore,
        alternarImovel, moverImovel, copiarServicos,
        alternarPai: (imovelId: number, no: NoTipo) => marcarTipos(imovelId, marcados => marcarPai(marcados, no, arvore)),
        alternarFilho: (imovelId: number, tipoId: number) => marcarTipos(imovelId, marcados => marcarFilho(marcados, tipoId)),
    };
}
