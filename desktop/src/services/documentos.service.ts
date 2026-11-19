import { invoke } from '@tauri-apps/api/core';
import { request } from './api';
import { buscarCaminhoDocumentos } from './configuracao.service';

export type TipoDocumento = 'CPF' | 'RG' | 'CNPJ' | 'CONTRATO_SOCIAL' | 'ESCRITURA' | 'PLANTA_HABITE_SE';

/** Documentos de empresa: um de cada tipo por empresa do cliente */
export const TIPOS_DOCUMENTO_PJ: TipoDocumento[] = ['CNPJ', 'CONTRATO_SOCIAL'];

/** Documentos do próprio imóvel (ADR 011) */
export const TIPOS_DOCUMENTO_IMOVEL: TipoDocumento[] = ['ESCRITURA', 'PLANTA_HABITE_SE'];

/** Registros do backend a que o documento fica ligado */
export interface VinculosDocumento {
    clienteId?: number;
    imovelId?: number;
    pfId?: number;
    pjId?: number;
}

export interface DocumentoPendente {
    tipoDocumento: TipoDocumento;
    descricao: string;
    file: File;
    /** Chave da empresa no formulário, nos documentos de PJ */
    empresa?: string;
    /** Empresa já salva, para ligar o documento a ela */
    pjId?: number;
}

export interface DocumentoRegistrado {
    id: number;
    descricao: string;
    localizado: string;
    clienteId?: number;
    pfId?: number;
    pjId?: number;
    dataCriacao?: string;
    dataAtualizado?: string;
}

/**
 * Converte um File do browser em Uint8Array para envio ao Rust
 */
async function fileToBytes(file: File): Promise<number[]> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsArrayBuffer(file);
        reader.onload = () => {
            const buffer = reader.result as ArrayBuffer;
            resolve(Array.from(new Uint8Array(buffer)));
        };
        reader.onerror = reject;
    });
}

/**
 * Constrói o nome da subpasta do cliente: "<id> - <nome>".
 * O nome é o da pessoa física ou, no cliente só PJ, a razão social (`nomeDoCliente`).
 * Ex: "42 - João Carlos de Souza"
 */
export function nomePastaCliente(clienteId: number, nomeCliente: string): string {
    const nomeLimpo = nomeCliente.trim().replace(/[/\\:*?"<>|]/g, '_');
    return `${clienteId} - ${nomeLimpo}`;
}

/**
 * Grava o arquivo em `<base>\<id> - <cliente>\<subpastas...>\<nomeArquivo>` pelo comando Rust e devolve o caminho.
 * O diretório base é o definido pelo administrador em Configurações, consultado a cada envio.
 */
async function gravarNaRede(file: File, pasta: { clienteId: number; nomeCliente: string }, subpastas: string[], nomeArquivo: string) {
    return invoke<string>('salvar_documento_rede_unc', {
        baseDir: await buscarCaminhoDocumentos(),
        subpastaCliente: nomePastaCliente(pasta.clienteId, pasta.nomeCliente),
        subpastas,
        nomeArquivo,
        bytes: await fileToBytes(file),
    });
}

/**
 * Grava o arquivo da OS em `<cliente>\Servicos\<id> - <projeto>\` (ADR 014) e devolve o caminho.
 * O nome leva a OS, a categoria e o nome original: `OS57_SAIDA_1731000000000_planta.pdf`.
 * OS antiga, sem projeto, grava em `<cliente>\Servicos\OS <id> - <título>\`.
 */
export function gravarDocumentoDaOs(
    file: File,
    os: { id: number; titulo: string; clienteId: number; nomeCliente: string; projeto: { id: number; titulo: string } | null },
    categoria: string,
): Promise<string> {
    const pastaDoServico = os.projeto ? `${os.projeto.id} - ${os.projeto.titulo}` : `OS ${os.id} - ${os.titulo}`;
    return gravarNaRede(
        file,
        { clienteId: os.clienteId, nomeCliente: os.nomeCliente },
        ['Servicos', pastaDoServico],
        `OS${os.id}_${categoria}_${Date.now()}_${file.name}`,
    );
}

/**
 * Grava o arquivo na pasta do cliente pela rede (comando Rust) e registra o caminho no backend.
 * O nome do arquivo é `<prefixo>_<timestamp>.<extensão>`.
 */
export async function arquivarDocumento(
    file: File,
    pasta: { clienteId: number; nomeCliente: string },
    prefixo: string,
    descricao: string,
    vinculos: VinculosDocumento,
): Promise<DocumentoRegistrado> {
    const extensao = file.name.split('.').pop() ?? 'bin';

    // 1) Salva fisicamente na rede via comando Rust
    const caminhoUNC = await gravarNaRede(file, pasta, [], `${prefixo}_${Date.now()}.${extensao}`);

    // 2) Registra o caminho no backend, com as ligações informadas
    return request<DocumentoRegistrado>('/documento', {
        method: 'POST',
        body: JSON.stringify({ descricao, localizado: caminhoUNC, ...vinculos }),
    });
}

/**
 * Salva TODOS os documentos pendentes na rede via Tauri (Rust),
 * e em seguida registra cada um no backend com o caminho UNC retornado.
 *
 * Esta função deve ser chamada APÓS o cliente ser criado/atualizado com sucesso.
 *
 * @param documentosPendentes  Lista de arquivos aguardando envio. Documento de PJ traz o `pjId`
 * @param clienteId            ID do cliente recém-criado/salvo
 * @param nomeCliente          Nome que dá nome à pasta (`nomeDoCliente`)
 * @param pfId                 ID da Pessoa Física, ligado aos documentos de PF
 */
export async function salvarDocumentosPendentes(
    documentosPendentes: DocumentoPendente[],
    clienteId: number,
    nomeCliente: string,
    pfId?: number | null,
): Promise<DocumentoRegistrado[]> {
    const resultados: DocumentoRegistrado[] = [];
    for (const doc of documentosPendentes) {
        const prefixo = `${doc.tipoDocumento}${doc.pjId ? `_PJ${doc.pjId}` : ''}`;
        // Ligado à empresa ou à pessoa física
        const vinculos = { clienteId, ...(doc.pjId ? { pjId: doc.pjId } : pfId ? { pfId } : {}) };
        resultados.push(await arquivarDocumento(doc.file, { clienteId, nomeCliente }, prefixo, doc.descricao, vinculos));
    }
    return resultados;
}
