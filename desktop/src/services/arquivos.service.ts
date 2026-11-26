import { invoke } from '@tauri-apps/api/core';
import { buscarCaminhoDocumentos } from './configuracao.service';
import { nomePastaCliente } from './documentos.service';

// Wrappers dos comandos Rust de arquivo (desktop/src-tauri/src/lib.rs e arquivos.rs).
// O diretório base vem da configuração CAMINHO_DOCUMENTOS, consultada a cada chamada.

/** Lê o conteúdo de um arquivo escolhido pelo usuário */
export async function lerArquivo(arquivo: File): Promise<Uint8Array> {
    return new Uint8Array(await arquivo.arrayBuffer());
}

/**
 * Grava o arquivo na pasta do cliente (`<base>\<id> - <nome>\<subpastas...>\<nomeArquivo>`) e devolve o caminho final.
 * Um arquivo com o mesmo nome é substituído: a tela confirma antes quando isso pode acontecer.
 */
export async function salvarNaPastaDoCliente(
    clienteId: number,
    nomePF: string,
    nomeArquivo: string,
    conteudo: Uint8Array,
    subpastas: string[] = [],
): Promise<string> {
    return invoke<string>('salvar_documento_rede_unc', {
        baseDir: await buscarCaminhoDocumentos(),
        subpastaCliente: nomePastaCliente(clienteId, nomePF),
        subpastas,
        nomeArquivo,
        bytes: Array.from(conteudo),
    });
}

/** Abre o arquivo com o aplicativo padrão do Windows. Só abre arquivos dentro da pasta de documentos. */
export async function abrirArquivo(caminho: string): Promise<void> {
    await invoke('abrir_arquivo', { baseDir: await buscarCaminhoDocumentos(), caminho });
}
