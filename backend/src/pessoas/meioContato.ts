import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Confere o canal da tabela de apoio `MeioContato`: origem do lead e canal do contato
 * de PF, PJ e proprietário do imóvel (ADR 011). Vazio não é conferido.
 */
export async function validarMeioContato(tx: Prisma.TransactionClient, meioContatoId?: number | null) {
    if (!meioContatoId) return;
    const meio = await tx.meioContato.findUnique({ where: { id: meioContatoId }, select: { id: true } });
    if (!meio) {
        throw new NotFoundException(`Meio de contato com ID ${meioContatoId} não encontrado.`);
    }
}
