import { invoke } from '@tauri-apps/api/core';
import { request } from './api';
import { buscarCaminhoDocumentos } from './configuracao.service';

export type TipoDocumento = 'CPF' | 'RG' | 'CNPJ' | 'INSCRICAO';

export interface DocumentoPendente {
    tipoDocumento: TipoDocumento;
    descricao: string;
    file: File;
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
 * Constrói o nome da subpasta do cliente:
 * "<id> - <nome da pessoa física>"
 * Ex: "42 - João Carlos de Souza"
 */
export function nomePastaCliente(clienteId: number, nomePF: string): string {
    const nomeLimpo = nomePF.trim().replace(/[/\\:*?"<>|]/g, '_');
    return `${clienteId} - ${nomeLimpo}`;
}

/**
 * Salva TODOS os documentos pendentes na rede via Tauri (Rust), 
 * e em seguida registra cada um no backend com o caminho UNC retornado.
 * 
 * Esta função deve ser chamada APÓS o cliente ser criado/atualizado com sucesso.
 * 
 * @param documentosPendentes  Lista de arquivos aguardando envio
 * @param clienteId            ID do cliente recém-criado/salvo
 * @param nomePF               Nome da Pessoa Física (titular do cliente)
 * @param pfId                 ID da Pessoa Física (opcional, para vincular no doc)
 * @param pjId                 ID da Pessoa Jurídica (opcional)
 */
export async function salvarDocumentosPendentes(
    documentosPendentes: DocumentoPendente[],
    clienteId: number,
    nomePF: string,
    pfId?: number,
    pjId?: number,
): Promise<DocumentoRegistrado[]> {
    if (!documentosPendentes.length) return [];

    // Diretório definido pelo administrador em Configurações (consultado a cada envio)
    const baseDir = await buscarCaminhoDocumentos();
    const subpasta = nomePastaCliente(clienteId, nomePF);
    const resultados: DocumentoRegistrado[] = [];

    for (const doc of documentosPendentes) {
        const timestamp = Date.now();
        const extensao = doc.file.name.split('.').pop() ?? 'bin';
        const nomeArquivo = `${doc.tipoDocumento}_${timestamp}.${extensao}`;

        // 1) Salva fisicamente na rede via comando Rust
        const caminhoUNC: string = await invoke('salvar_documento_rede_unc', {
            baseDir,
            subpastaCliente: subpasta,
            nomeArquivo,
            bytes: await fileToBytes(doc.file),
        });

        // 2) Registra o caminho no backend
        const registrado = await request<DocumentoRegistrado>('/documento', {
            method: 'POST',
            body: JSON.stringify({
                descricao: doc.descricao,
                localizado: caminhoUNC,
                clienteId,
                pfId,
                pjId,
            }),
        });

        resultados.push(registrado);
    }

    return resultados;
}
