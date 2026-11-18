import { useEffect, useState } from 'react';
import { pessoaJuridicaBuscarPorCNPJ } from '../../../services/clientes.service';
import type { DocumentoPendente, DocumentoRegistrado, TipoDocumento } from '../../../services/documentos.service';
import {
    imovelBuscarPorId,
    imovelBuscarTipos,
    imovelBuscarTodos,
    type IImovel,
    type ImovelCompleto,
    type ImovelListado,
    type ITipoImovel,
} from '../../../services/imoveis.service';
import { somenteDigitos } from '../../../utils/formatters';
import type { PessoaForm } from '../../cliente/cliente.form';
import { useBuscaCep } from '../../cliente/hooks/useBuscaCep';
import { useMeiosContato } from '../../cliente/hooks/useMeiosContato';
import {
    documentosValidosImovel,
    imovelFormInicial,
    imovelParaForm,
    validarImovelForm,
    type CampoImovel,
    type ContextoClienteImovel,
    type EmpresaProprietariaForm,
    type ImovelForm,
    type OpcaoProprietario,
    type ResultadoImovelModal,
} from '../imovel.form';

export interface OpcoesImovelForm {
    /** Imóvel já cadastrado: carrega os dados, os documentos arquivados e as cópias do proprietário */
    imovelId?: number;
    /** Alterações já feitas e ainda não gravadas (cadastro de cliente). Têm prioridade sobre o banco. */
    inicial?: { form: ImovelForm; documentos: DocumentoPendente[] };
    contexto: ContextoClienteImovel;
    /** Imóveis que já são do cliente: não aparecem como sugestão de vínculo */
    imoveisDoCliente: number[];
    /** Grava na hora (contrato) ou só guarda (cadastro de cliente). O erro lançado aparece na modal. */
    onConfirmar: (resultado: ResultadoImovelModal) => Promise<void> | void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Cópias já arquivadas do proprietário carregado, para o botão de anexo dizer "Substituir" */
function copiasDoDono(imovel: ImovelCompleto | null): Partial<Record<TipoDocumento, boolean>> {
    const pf = imovel?.proprietarioPf;
    const pj = imovel?.proprietarioPj;
    return {
        CPF: Boolean(pf?.copiaCpf),
        RG: Boolean(pf?.rg?.copiaRg),
        CNPJ: Boolean(pj?.copiaCnpj),
        CONTRATO_SOCIAL: Boolean(pj?.copiaContratoSocial),
    };
}

/** Estado da modal de imóvel: formulário, anexos, sugestões de imóvel já cadastrado no CEP e confirmação */
export function useImovelForm({ imovelId, inicial, contexto, imoveisDoCliente, onConfirmar }: OpcoesImovelForm) {
    const [form, setForm] = useState<ImovelForm>(inicial?.form ?? imovelFormInicial);
    const [documentos, setDocumentos] = useState<DocumentoPendente[]>(inicial?.documentos ?? []);
    const [carregado, setCarregado] = useState<ImovelCompleto | null>(null);
    const [tipos, setTipos] = useState<ITipoImovel[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [sugestoes, setSugestoes] = useState<ImovelListado[]>([]);
    const meios = useMeiosContato();

    const { buscandoCep, buscarCep } = useBuscaCep(
        end => setForm(atual => ({ ...atual, ...end, estado: end.estado || atual.estado })),
        mensagem => setErro(mensagem),
    );

    // Carrega uma vez ao abrir (dependências vazias de propósito): os dados vêm do banco,
    // ou de `inicial` quando já foram editados. A modal é recriada a cada abertura.
    useEffect(() => {
        let ativo = true;
        Promise.all([imovelBuscarTipos(), imovelId ? imovelBuscarPorId(imovelId) : Promise.resolve(null)])
            .then(([listaTipos, imovel]) => {
                if (!ativo) return;
                setTipos(listaTipos);
                setCarregado(imovel);
                if (imovel && !inicial) setForm(imovelParaForm(imovel, contexto));
            })
            .catch(err => ativo && setErroCarregamento(mensagemDe(err)))
            .finally(() => ativo && setCarregando(false));
        return () => { ativo = false; };
    }, []);

    const alterar = (campo: CampoImovel, valor: string) => setForm(atual => ({ ...atual, [campo]: valor }));

    const alterarProprietario = (proprietario: OpcaoProprietario) =>
        setForm(atual => ({
            ...atual,
            proprietario,
            // Com uma empresa só, ela já vem marcada
            empresaClienteCnpj: atual.empresaClienteCnpj || (contexto.empresas.length === 1 ? somenteDigitos(contexto.empresas[0].cnpj) : ''),
        }));

    const alterarOutraPf = (campo: keyof PessoaForm, valor: string) =>
        setForm(atual => ({ ...atual, outraPf: { ...atual.outraPf, [campo]: campo === 'estadoCivilId' ? Number(valor) : valor } }));

    const alterarOutraPj = (campo: keyof EmpresaProprietariaForm, valor: string) =>
        setForm(atual => ({ ...atual, outraPj: { ...atual.outraPj, [campo]: valor } }));

    /** Imóveis já cadastrados no mesmo CEP: o usuário pode vincular um deles em vez de duplicar */
    const procurarCadastrados = async (cep: string) => {
        const digitos = somenteDigitos(cep);
        if (imovelId || digitos.length !== 8) return;
        try {
            const { imoveis } = await imovelBuscarTodos(1, 10, { busca: digitos });
            setSugestoes(imoveis.filter(i => i.cep === digitos && !imoveisDoCliente.includes(i.id)));
        } catch {
            // A sugestão é só uma ajuda: sem ela, o cadastro segue
            setSugestoes([]);
        }
    };

    const sairDoCep = (cep: string) => {
        buscarCep(cep);
        procurarCadastrados(cep);
    };

    /** CNPJ já cadastrado: traz a razão social e o nome fantasia da empresa proprietária */
    const buscarEmpresaProprietaria = async () => {
        const cnpj = somenteDigitos(form.outraPj.cnpj);
        if (cnpj.length !== 14) return;
        try {
            const existente = await pessoaJuridicaBuscarPorCNPJ(cnpj);
            if (existente) {
                setForm(atual => ({
                    ...atual,
                    outraPj: { cnpj: existente.cnpj, razaoSocial: existente.razaoSocial, nomeFantasia: existente.nomeFantasia || '' },
                }));
            }
        } catch (err) {
            setErro(`Não foi possível consultar o CNPJ: ${mensagemDe(err)}`);
        }
    };

    const anexar = (tipoDocumento: TipoDocumento, descricao: string, file: File) =>
        setDocumentos(atual => [...atual.filter(d => d.tipoDocumento !== tipoDocumento), { tipoDocumento, descricao, file }]);

    const removerAnexo = (tipoDocumento: TipoDocumento) => setDocumentos(atual => atual.filter(d => d.tipoDocumento !== tipoDocumento));

    const executar = async (resultado: ResultadoImovelModal) => {
        setSalvando(true);
        setErro(null);
        try {
            await onConfirmar(resultado);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setSalvando(false);
        }
    };

    const confirmar = () => {
        const docs = documentosValidosImovel(form, documentos);
        const erroValidacao = validarImovelForm(form, contexto, docs);
        if (erroValidacao) {
            setErro(erroValidacao);
            return;
        }
        return executar({ tipo: 'form', form, documentos: docs });
    };

    const vincular = (imovel: IImovel) => executar({ tipo: 'vincular', imovel });

    // As cópias do proprietário só valem enquanto ele continua o mesmo do banco
    const mesmoDono = carregado !== null && imovelParaForm(carregado, contexto).proprietario === form.proprietario;
    const copias = mesmoDono ? copiasDoDono(carregado) : {};
    const arquivados: DocumentoRegistrado[] = carregado?.documentos.map(d => d.documento) ?? [];

    return {
        form,
        documentos,
        arquivados,
        copias,
        tipos,
        meios,
        sugestoes,
        carregando,
        erroCarregamento,
        erro,
        fecharErro: () => setErro(null),
        salvando,
        buscandoCep,
        alterar,
        alterarProprietario,
        alterarOutraPf,
        alterarOutraPj,
        sairDoCep,
        buscarEmpresaProprietaria,
        anexar,
        removerAnexo,
        confirmar,
        vincular,
    };
}
