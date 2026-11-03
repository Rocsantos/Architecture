import React, { useEffect, useState } from 'react';
import {
    clienteAtualiza,
    clienteBuscarPorId,
    clienteCadastrar,
    clienteMarcarCopias,
    ClienteResponse,
    getClienteEmEdicaoId,
    limparClienteEmEdicao,
    setClienteEmEdicaoId,
} from '../../../services/clientes.service';
import { ApiError } from '../../../services/api';
import {
    DocumentoPendente,
    salvarDocumentosPendentes,
    TipoDocumento,
} from '../../../services/documentos.service';
import {
    ClienteFormState,
    clienteParaForm,
    copiasDoCliente,
    formInicial,
    formParaPayload,
    TIPOS_DOCUMENTO_PJ,
    validarClienteForm,
} from '../cliente.form';
import { useBuscaCep } from './useBuscaCep';

export interface StatusFormulario {
    type: 'success' | 'error' | 'warning';
    message: string;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export function useClienteForm() {
    const [form, setForm] = useState<ClienteFormState>(formInicial);
    const [clienteAtual, setClienteAtual] = useState<ClienteResponse | null>(null);
    const [carregando, setCarregando] = useState(false);
    const [etapaSalvamento, setEtapaSalvamento] = useState<string | null>(null);
    const [status, setStatus] = useState<StatusFormulario | null>(null);
    // Fila de documentos pendentes — gravados na rede apenas após o submit
    const [documentosPendentes, setDocumentosPendentes] = useState<DocumentoPendente[]>([]);

    const { buscandoCep, buscarCep } = useBuscaCep(
        (end) => setForm(prev => ({ ...prev, ...end, estado: end.estado || prev.estado })),
        (message) => setStatus({ type: 'error', message })
    );

    const aplicarCliente = (c: ClienteResponse) => {
        setClienteAtual(c);
        setForm(clienteParaForm(c));
    };

    // Carrega do backend o cliente marcado para edição (sempre dados atualizados)
    useEffect(() => {
        const id = getClienteEmEdicaoId();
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
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const valor = type === 'checkbox'
            ? (e.target as HTMLInputElement).checked
            : name === 'estadoCivilId' ? Number(value) : value;
        setForm(prev => ({ ...prev, [name]: valor }));
    };

    const anexarDocumento = (tipoDocumento: TipoDocumento, descricao: string, file: File) => {
        // Substitui qualquer doc pendente do mesmo tipo
        setDocumentosPendentes(prev => [
            ...prev.filter(d => d.tipoDocumento !== tipoDocumento),
            { tipoDocumento, descricao, file },
        ]);
    };

    const removerDocumento = (tipoDocumento: TipoDocumento) => {
        setDocumentosPendentes(prev => prev.filter(d => d.tipoDocumento !== tipoDocumento));
    };

    const limpar = () => {
        limparClienteEmEdicao();
        setClienteAtual(null);
        setForm(formInicial);
        setDocumentosPendentes([]);
        setStatus(null);
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Documentos de PJ são descartados se o vínculo com empresa foi desmarcado
        const docs = form.ehEmpresa
            ? documentosPendentes
            : documentosPendentes.filter(d => !TIPOS_DOCUMENTO_PJ.includes(d.tipoDocumento));
        const tipos = docs.map(d => d.tipoDocumento);

        const erroValidacao = validarClienteForm(form, tipos);
        if (erroValidacao) {
            setStatus({ type: 'error', message: erroValidacao });
            return;
        }

        const nome = form.nome.trim();
        const acao = clienteAtual ? 'atualizado' : 'cadastrado';
        const avisos: string[] = [];
        let salvo: ClienteResponse;

        setStatus(null);
        setEtapaSalvamento('Salvando cliente...');
        try {
            const payload = formParaPayload(form, copiasDoCliente(clienteAtual), Boolean(clienteAtual));
            if (clienteAtual) {
                salvo = await clienteAtualiza(clienteAtual, payload);
            } else {
                const resultado = await clienteCadastrar(payload);
                salvo = resultado.cliente;
                avisos.push(...resultado.avisos);
            }
        } catch (err) {
            console.error('Erro ao salvar cliente:', err);
            setStatus({ type: 'error', message: mensagemDe(err) || 'Erro ao processar requisição com o backend.' });
            setEtapaSalvamento(null);
            return;
        }

        // Após cliente salvo, grava documentos pendentes na rede via Tauri
        let documentosSalvos = false;
        if (docs.length > 0) {
            setEtapaSalvamento(`Salvando ${docs.length} documento(s) na rede...`);
            try {
                await salvarDocumentosPendentes(docs, salvo.id, nome, salvo.pfId, salvo.pjId ?? undefined);
                setDocumentosPendentes([]);
                documentosSalvos = true;
            } catch (err) {
                avisos.push(`falha ao arquivar documentos na rede: ${mensagemDe(err)}`);
            }

            if (documentosSalvos) {
                try {
                    await clienteMarcarCopias(salvo, tipos);
                } catch (err) {
                    avisos.push(`documentos arquivados, mas falha ao marcar as cópias: ${mensagemDe(err)}`);
                }
            }
        }

        const falhouDocumentos = docs.length > 0 && !documentosSalvos;
        if (clienteAtual || falhouDocumentos) {
            // Permanece (ou entra) em modo edição com os dados atualizados,
            // para que documentos que falharam possam ser reenviados
            setClienteEmEdicaoId(salvo.id);
            try {
                aplicarCliente(await clienteBuscarPorId(salvo.id));
            } catch {
                aplicarCliente(salvo);
            }
        } else {
            setForm(formInicial);
        }

        const sufixoDocs = documentosSalvos ? ` e ${docs.length} documento(s) arquivado(s) na rede` : '';
        setStatus(avisos.length
            ? { type: 'warning', message: `Cliente "${nome}" ${acao}${sufixoDocs}, mas: ${avisos.join('; ')}` }
            : { type: 'success', message: `Cliente "${nome}" ${acao}${sufixoDocs} com sucesso!` });
        setEtapaSalvamento(null);
    };

    return {
        form,
        handleChange,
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
        buscandoCep,
        buscarCep,
        submit,
        limpar,
    };
}
