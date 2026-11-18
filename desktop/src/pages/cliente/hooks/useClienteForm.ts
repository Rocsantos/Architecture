import React, { useEffect, useState } from 'react';
import {
    clienteAtualizar,
    clienteBuscarPorId,
    clienteCadastrar,
    clienteMarcarCopias,
    ClienteResponse,
    getClienteEmEdicaoId,
    limparClienteEmEdicao,
    nomeDoCliente,
    pessoaJuridicaBuscarPorCNPJ,
    setClienteEmEdicaoId,
} from '../../../services/clientes.service';
import { ApiError } from '../../../services/api';
import {
    DocumentoPendente,
    salvarDocumentosPendentes,
    TipoDocumento,
    TIPOS_DOCUMENTO_PJ,
} from '../../../services/documentos.service';
import { imoveisDoCliente } from '../../../services/imoveis.service';
import { somenteDigitos } from '../../../utils/formatters';
import type { ContextoClienteImovel, ResultadoImovelModal } from '../../imovel/imovel.form';
import { novaChaveImovel, salvarImoveisDoCliente, type ImovelNoCliente } from '../../imovel/imovel.salvar';
import {
    CampoEmpresa,
    ClienteFormState,
    clienteParaForm,
    copiasDoCliente,
    documentosValidos,
    empresaInicial,
    empresaParaForm,
    formInicial,
    formParaPayload,
    PessoaForm,
    TipoCliente,
    validarClienteForm,
} from '../cliente.form';

export interface StatusFormulario {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
}

export interface OpcoesClienteForm {
    /** Dados iniciais de um cadastro novo, como os do lead convertido */
    inicial?: Partial<ClienteFormState>;
    /** Lead que vira o cliente cadastrado */
    leadId?: number;
    /** Sem ele, o formulário usa a sessão de edição da tela de clientes. Com ele, avisa o cliente salvo e não entra em edição. */
    onSalvo?: (cliente: ClienteResponse, avisos: string[]) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Imóveis vinculados ao cliente carregado, como cartões sem alterações */
const imoveisParaForm = (c: ClienteResponse): ImovelNoCliente[] =>
    imoveisDoCliente(c).map(imovel => ({ chave: novaChaveImovel(), id: imovel.id, imovel, documentos: [] }));

/** Tipos de documento pendentes de cada empresa salva, pelo CNPJ */
function documentosComEmpresa(docs: DocumentoPendente[], form: ClienteFormState, salvo: ClienteResponse) {
    const pjIdPorChave = new Map(form.empresas.map(e => {
        const cnpj = somenteDigitos(e.cnpj);
        return [e.chave, salvo.pessoasJuridicas.find(v => v.pj.cnpj === cnpj)?.pjId];
    }));
    return docs.map(d => (d.empresa ? { ...d, pjId: pjIdPorChave.get(d.empresa) } : d));
}

export function useClienteForm(opcoes: OpcoesClienteForm = {}) {
    const { inicial, leadId, onSalvo } = opcoes;
    const usaSessao = !onSalvo;
    const formNovo = { ...formInicial, ...inicial };

    const [form, setForm] = useState<ClienteFormState>(formNovo);
    const [clienteAtual, setClienteAtual] = useState<ClienteResponse | null>(null);
    const [carregando, setCarregando] = useState(false);
    const [etapaSalvamento, setEtapaSalvamento] = useState<string | null>(null);
    const [status, setStatus] = useState<StatusFormulario | null>(null);
    // Fila de documentos pendentes — gravados na rede apenas após o submit
    const [documentosPendentes, setDocumentosPendentes] = useState<DocumentoPendente[]>([]);
    // Imóveis do cliente (ADR 011): gravados depois do cliente, como as empresas
    const [imoveis, setImoveis] = useState<ImovelNoCliente[]>([]);
    const [imoveisRemovidos, setImoveisRemovidos] = useState<number[]>([]);
    /** Modal de imóvel aberta: `chave` do cartão em edição, ou vazia para um imóvel novo */
    const [imovelAberto, setImovelAberto] = useState<{ chave?: string } | null>(null);

    const aplicarCliente = (c: ClienteResponse) => {
        setClienteAtual(c);
        setForm(clienteParaForm(c));
        setImoveis(imoveisParaForm(c));
        setImoveisRemovidos([]);
    };

    // Carrega do backend o cliente marcado para edição (sempre dados atualizados)
    useEffect(() => {
        const id = usaSessao ? getClienteEmEdicaoId() : null;
        if (!id) return;

        let ativo = true;
        setCarregando(true);
        clienteBuscarPorId(id)
            .then(c => ativo && aplicarCliente(c))
            .catch(err => {
                if (!ativo) return;
                limparClienteEmEdicao();
                setStatus({
                    type: 'error',
                    message: err instanceof ApiError && err.statusCode === 404
                        ? `Cliente #${id} não foi encontrado. O formulário foi aberto para um novo cadastro.`
                        : mensagemDe(err),
                });
            })
            .finally(() => ativo && setCarregando(false));

        return () => { ativo = false; };
    }, [usaSessao]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        const valor = name === 'estadoCivilId' ? Number(value) : value;
        setForm(prev => ({ ...prev, [name]: valor }));
    };

    /** Campos da pessoa física do cliente */
    const alterarPessoa = (campo: keyof PessoaForm, valor: string) =>
        setForm(prev => ({ ...prev, [campo]: campo === 'estadoCivilId' ? Number(valor) : valor }));

    /** Troca entre cliente PF e só PJ. Só no cadastro: depois, o tipo fica fixo. */
    const alterarTipo = (tipo: TipoCliente) =>
        setForm(prev => ({
            ...prev,
            tipo,
            // Cliente só PJ começa com uma empresa e não pode ser o representante
            empresas: tipo === 'PJ'
                ? (prev.empresas.length ? prev.empresas : [empresaInicial('PJ')])
                    .map(e => (e.representante === 'CLIENTE' ? { ...e, representante: 'NENHUM' as const } : e))
                : prev.empresas,
        }));

    const atualizarEmpresa = (chave: string, mudar: (e: ClienteFormState['empresas'][number]) => Partial<ClienteFormState['empresas'][number]>) =>
        setForm(prev => ({ ...prev, empresas: prev.empresas.map(e => (e.chave === chave ? { ...e, ...mudar(e) } : e)) }));

    const alterarEmpresa = (chave: string, campo: CampoEmpresa, valor: string) =>
        atualizarEmpresa(chave, () => ({ [campo]: valor }));

    const alterarRepresentante = (chave: string, campo: keyof PessoaForm, valor: string) =>
        atualizarEmpresa(chave, e => ({ outro: { ...e.outro, [campo]: campo === 'estadoCivilId' ? Number(valor) : valor } }));

    const adicionarEmpresa = () => setForm(prev => ({ ...prev, empresas: [...prev.empresas, empresaInicial(prev.tipo)] }));

    const removerEmpresa = (chave: string) => {
        setForm(prev => ({ ...prev, empresas: prev.empresas.filter(e => e.chave !== chave) }));
        setDocumentosPendentes(prev => prev.filter(d => d.empresa !== chave));
    };

    /** CNPJ já cadastrado: traz os dados da empresa para vinculá-la, em vez de criar outra */
    const buscarEmpresa = async (chave: string) => {
        const empresa = form.empresas.find(e => e.chave === chave);
        const cnpj = somenteDigitos(empresa?.cnpj ?? '');
        if (!empresa || cnpj.length !== 14) return;
        try {
            const existente = await pessoaJuridicaBuscarPorCNPJ(cnpj);
            if (!existente || existente.id === empresa.id) return;
            const dados = empresaParaForm(existente, clienteAtual?.pfId ?? null);
            atualizarEmpresa(chave, () => ({ ...dados, chave }));
            setStatus({
                type: 'info',
                message: `A empresa ${existente.razaoSocial} já está cadastrada. Os dados dela foram carregados e ela será vinculada a este cliente ao salvar.`,
            });
        } catch (err) {
            setStatus({ type: 'error', message: `Não foi possível consultar o CNPJ: ${mensagemDe(err)}` });
        }
    };

    /** PF e empresas do formulário, para a modal oferecer "o próprio cliente" e "empresa do cliente" */
    const contextoImovel: ContextoClienteImovel = {
        pessoaFisica: form.tipo === 'PF' ? { id: clienteAtual?.pfId ?? null, nome: form.nome.trim() || 'Titular do cliente' } : null,
        empresas: form.empresas
            .map(e => ({ id: e.id, cnpj: somenteDigitos(e.cnpj), razaoSocial: e.razaoSocial.trim() }))
            .filter(e => e.cnpj.length === 14),
    };

    /** Guarda o que a modal devolveu. Nada vai ao backend até o cliente ser salvo. */
    const confirmarImovel = (resultado: ResultadoImovelModal) => {
        const chave = imovelAberto?.chave;
        if (resultado.tipo === 'vincular') {
            const { imovel } = resultado;
            setImoveisRemovidos(atual => atual.filter(id => id !== imovel.id));
            setImoveis(atual => atual.some(i => i.id === imovel.id)
                ? atual
                : [...atual, { chave: novaChaveImovel(), id: imovel.id, imovel, vincular: true, documentos: [] }]);
        } else if (chave) {
            setImoveis(atual => atual.map(i => (i.chave === chave ? { ...i, form: resultado.form, documentos: resultado.documentos } : i)));
        } else {
            setImoveis(atual => [...atual, { chave: novaChaveImovel(), form: resultado.form, documentos: resultado.documentos }]);
        }
        setImovelAberto(null);
    };

    /** Tira o imóvel do cliente. O vínculo de um imóvel já cadastrado é desfeito ao salvar. */
    const removerImovel = (chave: string) => {
        const item = imoveis.find(i => i.chave === chave);
        if (item?.id && !item.vincular) setImoveisRemovidos(atual => [...atual, item.id as number]);
        setImoveis(atual => atual.filter(i => i.chave !== chave));
    };

    const anexarDocumento = (tipoDocumento: TipoDocumento, descricao: string, file: File, empresa?: string) => {
        // Substitui o pendente do mesmo tipo (e da mesma empresa)
        setDocumentosPendentes(prev => [
            ...prev.filter(d => !(d.tipoDocumento === tipoDocumento && d.empresa === empresa)),
            { tipoDocumento, descricao, file, empresa },
        ]);
    };

    const removerDocumento = (tipoDocumento: TipoDocumento, empresa?: string) => {
        setDocumentosPendentes(prev => prev.filter(d => !(d.tipoDocumento === tipoDocumento && d.empresa === empresa)));
    };

    const limpar = () => {
        if (usaSessao) limparClienteEmEdicao();
        setClienteAtual(null);
        setForm(formNovo);
        setDocumentosPendentes([]);
        setImoveis([]);
        setImoveisRemovidos([]);
        setStatus(null);
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        const docs = documentosValidos(form, documentosPendentes);
        const tiposPF = docs.filter(d => !d.empresa).map(d => d.tipoDocumento);

        const erroValidacao = validarClienteForm(form, tiposPF);
        if (erroValidacao) {
            setStatus({ type: 'error', message: erroValidacao });
            return;
        }

        const acao = clienteAtual ? 'atualizado' : 'cadastrado';
        const avisos: string[] = [];
        let salvo: ClienteResponse;

        setStatus(null);
        setEtapaSalvamento('Salvando cliente...');
        try {
            const payload = formParaPayload(form, copiasDoCliente(clienteAtual), clienteAtual ? undefined : leadId);
            if (clienteAtual) {
                salvo = await clienteAtualizar(clienteAtual, payload);
            } else {
                salvo = await clienteCadastrar(payload);
            }
        } catch (err) {
            console.error('Erro ao salvar cliente:', err);
            setStatus({ type: 'error', message: mensagemDe(err) || 'Erro ao processar requisição com o backend.' });
            setEtapaSalvamento(null);
            return;
        }
        const nome = nomeDoCliente(salvo);

        // Após cliente salvo, grava documentos pendentes na rede via Tauri
        let documentosSalvos = false;
        if (docs.length > 0) {
            setEtapaSalvamento(`Salvando ${docs.length} documento(s) na rede...`);
            const comEmpresa = documentosComEmpresa(docs, form, salvo);
            try {
                await salvarDocumentosPendentes(comEmpresa, salvo.id, nome, salvo.pfId);
                setDocumentosPendentes([]);
                documentosSalvos = true;
            } catch (err) {
                avisos.push(`falha ao arquivar documentos na rede: ${mensagemDe(err)}`);
            }

            if (documentosSalvos) {
                const tiposPorEmpresa = new Map<number, TipoDocumento[]>();
                for (const d of comEmpresa) {
                    if (d.pjId && TIPOS_DOCUMENTO_PJ.includes(d.tipoDocumento)) {
                        tiposPorEmpresa.set(d.pjId, [...(tiposPorEmpresa.get(d.pjId) ?? []), d.tipoDocumento]);
                    }
                }
                try {
                    await clienteMarcarCopias(salvo, tiposPF, tiposPorEmpresa);
                } catch (err) {
                    avisos.push(`documentos arquivados, mas falha ao marcar as cópias: ${mensagemDe(err)}`);
                }
            }
        }

        // Depois do cliente e dos documentos dele: os imóveis, que podem ter o cliente como proprietário
        let imoveisPendentes: ImovelNoCliente[] = [];
        let removidosPendentes: number[] = [];
        if (imoveis.some(i => i.form || i.vincular) || imoveisRemovidos.length > 0) {
            setEtapaSalvamento('Salvando imóveis...');
            const resultado = await salvarImoveisDoCliente(imoveis, imoveisRemovidos, {
                id: salvo.id,
                nome,
                ids: { pfId: salvo.pfId, empresas: salvo.pessoasJuridicas.map(v => ({ id: v.pjId, cnpj: v.pj.cnpj })) },
            });
            avisos.push(...resultado.avisos);
            imoveisPendentes = resultado.falharam;
            removidosPendentes = resultado.removidosFalharam;
        }
        setEtapaSalvamento(null);

        if (onSalvo) {
            onSalvo(salvo, avisos);
            return;
        }

        const falhouDocumentos = docs.length > 0 && !documentosSalvos;
        if (clienteAtual || falhouDocumentos || avisos.length > 0) {
            // Permanece (ou entra) em modo edição com os dados atualizados,
            // para que documentos que falharam possam ser reenviados
            setClienteEmEdicaoId(salvo.id);
            try {
                aplicarCliente(await clienteBuscarPorId(salvo.id));
            } catch {
                aplicarCliente(salvo);
            }
            // Imóveis que não foram gravados continuam na tela, com os anexos, para nova tentativa
            if (imoveisPendentes.length) {
                setImoveis(atual => [...atual.filter(i => !imoveisPendentes.some(p => p.id && p.id === i.id)), ...imoveisPendentes]);
            }
            if (removidosPendentes.length) {
                setImoveis(atual => atual.filter(i => !i.id || !removidosPendentes.includes(i.id)));
                setImoveisRemovidos(removidosPendentes);
            }
        } else {
            setForm(formNovo);
            setImoveis([]);
            setImoveisRemovidos([]);
        }

        const sufixoDocs = documentosSalvos ? ` e ${docs.length} documento(s) arquivado(s) na rede` : '';
        setStatus(avisos.length
            ? { type: 'warning', message: `Cliente "${nome}" ${acao}${sufixoDocs}, mas: ${avisos.join('; ')}` }
            : { type: 'success', message: `Cliente "${nome}" ${acao}${sufixoDocs} com sucesso!` });
    };

    return {
        form,
        handleChange,
        alterarPessoa,
        alterarTipo,
        alterarEmpresa,
        alterarRepresentante,
        adicionarEmpresa,
        removerEmpresa,
        buscarEmpresa,
        clienteAtual,
        modoEdicao: Boolean(clienteAtual),
        carregando,
        salvando: etapaSalvamento !== null,
        etapaSalvamento,
        status,
        fecharStatus: () => setStatus(null),
        documentosPendentes,
        copias: copiasDoCliente(clienteAtual),
        anexarDocumento,
        removerDocumento,
        imoveis,
        imovelAberto,
        abrirImovel: (chave?: string) => setImovelAberto({ chave }),
        fecharImovel: () => setImovelAberto(null),
        confirmarImovel,
        removerImovel,
        contextoImovel,
        submit,
        limpar,
    };
}

export type ClienteFormControle = ReturnType<typeof useClienteForm>;
