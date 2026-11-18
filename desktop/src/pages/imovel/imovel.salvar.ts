import { empresaMarcarCopias, pessoaMarcarCopias } from '../../services/clientes.service';
import { arquivarDocumento, TIPOS_DOCUMENTO_IMOVEL, type DocumentoPendente, type TipoDocumento } from '../../services/documentos.service';
import {
    descreverImovel,
    imovelAtualizar,
    imovelCadastrar,
    imovelDesvincularCliente,
    imovelVincularCliente,
    type IImovel,
    type ImovelCompleto,
} from '../../services/imoveis.service';
import { documentosValidosImovel, enderecoDoForm, imovelParaPayload, type IdsCliente, type ImovelForm } from './imovel.form';

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Cliente já salvo: nomeia a pasta dos documentos e resolve "o próprio cliente" e "empresa do cliente" */
export interface ClienteDoImovel {
    id: number;
    nome: string;
    ids: IdsCliente;
}

/** Imóvel novo (sem `id`) ou já cadastrado, com o formulário e os anexos da modal */
export interface ImovelParaSalvar {
    id?: number;
    form: ImovelForm;
    documentos: DocumentoPendente[];
}

/**
 * Arquiva os documentos na pasta do cliente. Os do imóvel ficam ligados ao imóvel; os do proprietário
 * terceiro, ao imóvel e à pessoa ou empresa dona, que recebe a marca de cópia arquivada.
 */
async function arquivarDocumentosImovel(imovel: ImovelCompleto, docs: DocumentoPendente[], cliente: ClienteDoImovel) {
    const pasta = { clienteId: cliente.id, nomeCliente: cliente.nome };
    const tiposDoDono: TipoDocumento[] = [];
    for (const d of docs) {
        if (TIPOS_DOCUMENTO_IMOVEL.includes(d.tipoDocumento)) {
            await arquivarDocumento(d.file, pasta, `${d.tipoDocumento}_IMOVEL${imovel.id}`, d.descricao, { imovelId: imovel.id });
            continue;
        }
        const dono = imovel.proprietarioPfId ? { pfId: imovel.proprietarioPfId } : imovel.proprietarioPjId ? { pjId: imovel.proprietarioPjId } : null;
        if (!dono) continue;
        await arquivarDocumento(d.file, pasta, `${d.tipoDocumento}_PROPRIETARIO_IMOVEL${imovel.id}`, d.descricao, { imovelId: imovel.id, ...dono });
        tiposDoDono.push(d.tipoDocumento);
    }
    if (!tiposDoDono.length) return;
    if (imovel.proprietarioPfId) await pessoaMarcarCopias(imovel.proprietarioPfId, imovel.proprietarioPf?.rg, tiposDoDono);
    else if (imovel.proprietarioPjId) await empresaMarcarCopias(imovel.proprietarioPjId, tiposDoDono);
}

/**
 * Grava o imóvel (novo vinculado ao cliente, ou existente) e depois os documentos.
 * Falha nos documentos não desfaz o imóvel: volta em `avisos`.
 */
export async function salvarImovel(item: ImovelParaSalvar, cliente: ClienteDoImovel): Promise<{ imovel: ImovelCompleto; avisos: string[] }> {
    const payload = imovelParaPayload(item.form, cliente.ids);
    const imovel = item.id ? await imovelAtualizar(item.id, payload) : await imovelCadastrar(payload, [cliente.id]);

    const avisos: string[] = [];
    const docs = documentosValidosImovel(item.form, item.documentos);
    if (docs.length) {
        try {
            await arquivarDocumentosImovel(imovel, docs, cliente);
        } catch (err) {
            avisos.push(`imóvel ${descreverImovel(imovel)} salvo, mas falha ao arquivar documentos: ${mensagemDe(err)}`);
        }
    }
    return { imovel, avisos };
}

// =========================================================================
// Imóveis no cadastro de cliente: gravados depois do cliente, como as empresas
// =========================================================================

/** Cartão de imóvel no formulário do cliente */
export interface ImovelNoCliente {
    /** Chave local, estável enquanto o formulário está aberto */
    chave: string;
    /** Imóvel já cadastrado */
    id?: number;
    /** Resumo do imóvel já cadastrado, para o cartão */
    imovel?: IImovel;
    /** Alterações a gravar. Ausente: o imóvel não muda */
    form?: ImovelForm;
    documentos: DocumentoPendente[];
    /** Imóvel de outro cliente, a vincular a este ao salvar */
    vincular?: boolean;
}

let sequencia = 0;
export const novaChaveImovel = () => `imovel-${Date.now()}-${sequencia++}`;

/** Endereço exibido no cartão: o que foi digitado ou o do imóvel cadastrado */
export const descreverImovelNoCliente = (item: ImovelNoCliente) =>
    item.form ? descreverImovel(enderecoDoForm(item.form)) : item.imovel ? descreverImovel(item.imovel) : 'Imóvel';

export interface ResultadoImoveisDoCliente {
    avisos: string[];
    /** Cartões que não foram gravados: continuam no formulário para nova tentativa */
    falharam: ImovelNoCliente[];
    /** Vínculos que não foram desfeitos */
    removidosFalharam: number[];
}

/**
 * Grava os imóveis do formulário do cliente já salvo: vincula os de outros clientes, cria os novos,
 * atualiza os editados e desfaz o vínculo dos removidos. Cada falha vira um aviso, sem desfazer o resto.
 */
export async function salvarImoveisDoCliente(
    itens: ImovelNoCliente[], removidos: number[], cliente: ClienteDoImovel,
): Promise<ResultadoImoveisDoCliente> {
    const resultado: ResultadoImoveisDoCliente = { avisos: [], falharam: [], removidosFalharam: [] };
    for (const item of itens) {
        try {
            if (item.id && item.vincular) await imovelVincularCliente(item.id, cliente.id);
            if (item.form) {
                const salvo = await salvarImovel({ id: item.id, form: item.form, documentos: item.documentos }, cliente);
                resultado.avisos.push(...salvo.avisos);
            }
        } catch (err) {
            resultado.avisos.push(`imóvel ${descreverImovelNoCliente(item)}: ${mensagemDe(err)}`);
            resultado.falharam.push(item);
        }
    }
    for (const id of removidos) {
        try {
            await imovelDesvincularCliente(id, cliente.id);
        } catch (err) {
            resultado.avisos.push(`não foi possível desvincular o imóvel #${id}: ${mensagemDe(err)}`);
            resultado.removidosFalharam.push(id);
        }
    }
    return resultado;
}
