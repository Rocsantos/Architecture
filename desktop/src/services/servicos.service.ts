import { request } from "./api";
import { limparCacheCatalogos, tiposServicoListar } from "./catalogos.service";

export interface ITipoServico {
    id?: number;
    titulo: string;
    descricao: string;
    referentes?: Array<{
        id?: number;
        associado?: ITipoServico;
    }>;
}

export interface IServicoAssociadoPayload {
    servicoPaiId: number;
    servicoFilhoId: number;
}

export interface ITipoServicoAssociado extends IServicoAssociadoPayload {
    id: number;
}

/**
 * Tipos de serviço e suas associações (pai → filho).
 * Sem fallback local: se a API falhar, o erro (ApiError) chega à tela.
 */
export const servicosService = {
    /** Todos os tipos de serviço ativos (GET /tipo-servico, todas as páginas) */
    async getTiposServico(): Promise<ITipoServico[]> {
        return tiposServicoListar();
    },

    /** Cadastra um novo tipo de serviço (POST /tipo-servico) */
    async cadastrarTipoServico(tipo: { titulo: string; descricao: string }): Promise<ITipoServico> {
        const criado = await request<ITipoServico>('/tipo-servico', {
            method: 'POST',
            body: JSON.stringify(tipo),
        });
        limparCacheCatalogos('tiposServico');
        return criado;
    },

    /** Associa um tipo filho a um tipo pai (POST /tipo-servico-associado) */
    async cadastrarTipoServicoAssociado(servicoPaiId: number, servicoFilhoId: number): Promise<ITipoServicoAssociado> {
        const payload: IServicoAssociadoPayload = { servicoPaiId, servicoFilhoId };
        return request<ITipoServicoAssociado>('/tipo-servico-associado', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    },
};
