import { HttpException, HttpStatus } from '@nestjs/common';
import ResponseDTO from './responseDTO.js';

/**
 * Executa a ação da controller e devolve em `ResponseDTO`.
 * Se a ação já devolve um `ResponseDTO` (ex.: lista paginada), ele é mantido.
 * No erro, mantém o status HTTP da exceção e o corpo no formato `ResponseDTO`.
 */
export async function responder(status: number, mensagem: string, acao: () => unknown) {
    try {
        const resultado = await acao();
        return resultado instanceof ResponseDTO ? resultado : new ResponseDTO(status, mensagem, resultado);
    } catch (erro) {
        const statusErro = erro instanceof HttpException ? erro.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
        const mensagemErro = erro instanceof Error ? erro.message : 'Erro inesperado';
        throw new HttpException(new ResponseDTO(statusErro, mensagemErro, null), statusErro);
    }
}
