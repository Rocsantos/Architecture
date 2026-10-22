import { request } from "./api";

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

export const servicosService = {
    /**
     * Busca todos os tipos de serviço cadastrados na API NestJS (GET /servico/tipo)
     * com fallback automático para o localStorage.
     */
    async getTiposServico(): Promise<ITipoServico[]> {
        try {
            const data = await request<ITipoServico[]>('/servico/tipo');
            if (Array.isArray(data)) {
                // Atualiza cache local
                localStorage.setItem('tipo_servico_cache', JSON.stringify(data));
                return data;
            }
            return data || [];
        } catch (error) {
            console.warn('API NestJS indisponível. Carregando tipos de serviço locais:', error);
            return recebeTipoServico();
        }
    },

    /**
     * Cadastra um novo tipo de serviço (POST /servico/tipo).
     */
    async cadastrarTipoServico(tipo: { titulo: string; descricao: string }): Promise<ITipoServico> {
        try {
            const criado = await request<ITipoServico>('/servico/tipo', {
                method: 'POST',
                body: JSON.stringify(tipo),
            });
            adicionaTipoServico(criado);
            return criado;
        } catch (error) {
            console.warn('API NestJS indisponível. Salvando tipo de serviço offline:', error);
            const fallback: ITipoServico = {
                id: Date.now(),
                titulo: tipo.titulo,
                descricao: tipo.descricao,
            };
            adicionaTipoServico(fallback);
            return fallback;
        }
    },

    /**
     * Associa um serviço a outro (POST /servico/associado).
     */
    async cadastrarTipoServicoAssociado(servicoPaiId: number, servicoFilhoId: number): Promise<any> {
        try {
            return await request('/servico/associado', {
                method: 'POST',
                body: JSON.stringify({ servicoPaiId, servicoFilhoId }),
            });
        } catch (error) {
            console.warn('Falha ao associar na API NestJS (armazenando localmente se offline):', error);
            const associacoes = JSON.parse(localStorage.getItem('servicos_associados') || '[]');
            associacoes.push({ servicoPaiId, servicoFilhoId });
            localStorage.setItem('servicos_associados', JSON.stringify(associacoes));
            return { message: 'Associação salva localmente (offline).' };
        }
    },
};

export function adicionaTipoServico(tipoServico: ITipoServico) {
    const tipos = recebeTipoServico();
    const existe = tipos.find(t => t.id && tipoServico.id && t.id === tipoServico.id);
    if (!existe) {
        tipos.push(tipoServico);
        localStorage.setItem('tipo_servico', JSON.stringify(tipos));
    }
}

export function recebeTipoServico(): ITipoServico[] {
    const tiposLocalStorage = localStorage.getItem('tipo_servico') || localStorage.getItem('tipo_servico_cache');
    if (tiposLocalStorage) {
        try {
            const parsed = JSON.parse(tiposLocalStorage);
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch {
            return [];
        }
    }
    return [];
}
