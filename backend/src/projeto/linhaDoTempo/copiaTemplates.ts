import { Prisma } from '@prisma/client';

/** Imóvel do contrato com os tipos marcados para ele (ADR 016) */
export interface ImovelParaCopia {
    imovelId: number;
    tipoServicoIds: number[];
}

/**
 * Copia para o projeto, uma vez por imóvel do contrato, as etapas ativas dos tipos marcados para o imóvel
 * e as setas entre elas (ADRs 013 e 016). Pula a etapa que o imóvel já tem no projeto, mesmo removida:
 * copiar de novo não desfaz uma remoção. As etapas novas entram no fim de cada coluna, na ordem do template
 * e dos imóveis. Devolve quantas foram copiadas.
 */
export async function copiarTemplates(tx: Prisma.TransactionClient, projetoId: number, imoveis: ImovelParaCopia[]): Promise<number> {
    const existentes = await tx.linhaDoTempo.findMany({
        where: { projetoId },
        select: { id: true, etapaId: true, imovelId: true, faseId: true, ordem: true, ativo: true },
    });

    // Fim de cada coluna do projeto, para as etapas novas entrarem depois das que já estão lá
    const fimDaColuna = new Map<number | null, number>();
    for (const item of existentes.filter(i => i.ativo)) {
        fimDaColuna.set(item.faseId, Math.max(fimDaColuna.get(item.faseId) ?? 0, item.ordem));
    }

    let copiadas = 0;
    for (const { imovelId, tipoServicoIds } of imoveis) {
        const etapas = await tx.etapa.findMany({
            where: { ativo: true, tipoServicoId: { in: [...new Set(tipoServicoIds)] } },
            orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
            select: { id: true, tipoServicoId: true, faseId: true, titulo: true, descricao: true },
        });
        const doImovel = existentes.filter(item => item.imovelId === imovelId);
        const jaCopiadas = new Set(doImovel.map(item => item.etapaId));
        const novas = etapas.filter(etapa => !jaCopiadas.has(etapa.id));

        const itemDaEtapa = new Map<number, number>(
            doImovel.filter(i => i.ativo && i.etapaId !== null).map(i => [i.etapaId as number, i.id]),
        );
        for (const etapa of novas) {
            const ordem = (fimDaColuna.get(etapa.faseId) ?? 0) + 1;
            fimDaColuna.set(etapa.faseId, ordem);
            const item = await tx.linhaDoTempo.create({
                data: {
                    projetoId,
                    imovelId,
                    etapaId: etapa.id,
                    tipoServicoId: etapa.tipoServicoId,
                    faseId: etapa.faseId,
                    titulo: etapa.titulo,
                    descricao: etapa.descricao,
                    ordem,
                },
                select: { id: true },
            });
            itemDaEtapa.set(etapa.id, item.id);
        }

        // Setas do template entre as etapas deste imóvel no projeto
        const etapaIds = [...itemDaEtapa.keys()];
        if (novas.length && etapaIds.length) {
            const conexoes = await tx.etapaConexao.findMany({
                where: { origemId: { in: etapaIds }, destinoId: { in: etapaIds } },
                select: { origemId: true, destinoId: true },
            });
            if (conexoes.length) {
                await tx.linhaDoTempoConexao.createMany({
                    data: conexoes.map(c => ({ origemId: itemDaEtapa.get(c.origemId) as number, destinoId: itemDaEtapa.get(c.destinoId) as number })),
                    skipDuplicates: true,
                });
            }
        }
        copiadas += novas.length;
    }
    return copiadas;
}

/**
 * Cria o projeto do contrato que acabou de ser assinado (regra 2, ADR 013), com a linha do tempo
 * copiada dos templates dos tipos de cada imóvel (ADR 016): o pai acumula as etapas dos filhos nas fases.
 */
export async function criarProjetoDoContrato(
    tx: Prisma.TransactionClient,
    contrato: { id: number; titulo: string; imoveis: ImovelParaCopia[] },
): Promise<number> {
    const projeto = await tx.projeto.create({ data: { contratoId: contrato.id, titulo: contrato.titulo }, select: { id: true } });
    await copiarTemplates(tx, projeto.id, contrato.imoveis);
    return projeto.id;
}
