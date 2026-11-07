import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CARGO_ADMIN } from '../../auth/permissao.guard.js';
import { UsuarioService } from './usuario.service.js';

const ADMIN = { id: 1, nome: CARGO_ADMIN, ativo: true };
const SOCIO = { id: 2, nome: 'SOCIO', ativo: true };

interface Cenario {
    /** Cargo do usuário alterado */
    alvo?: typeof ADMIN | null;
    /** Cargo de quem faz a alteração */
    solicitante?: typeof ADMIN | null;
    totalAdmins?: number;
    alvoAtivo?: boolean;
}

const criarPrisma = ({ alvo = SOCIO, solicitante = ADMIN, totalAdmins = 2, alvoAtivo = true }: Cenario = {}) => ({
    usuario: {
        // A service busca o alvo com `include` e o solicitante com `select`
        findUnique: vi.fn(async (args: { where: { id?: string; email?: string; username?: string }; select?: unknown }) => {
            if (args.select) return { cargo: solicitante };
            if (args.where.id) return { id: args.where.id, password: 'hash', ativo: alvoAtivo, cargo: alvo };
            return null;
        }),
        count: vi.fn().mockResolvedValue(totalAdmins),
        create: vi.fn().mockResolvedValue({ id: 'novo', password: 'hash' }),
        update: vi.fn().mockResolvedValue({ id: 'alvo', password: 'hash' }),
        delete: vi.fn().mockResolvedValue({}),
        findMany: vi.fn().mockResolvedValue([]),
    },
    cargo: {
        findFirst: vi.fn(async ({ where }: { where: { id: number } }) =>
            [ADMIN, SOCIO].find(c => c.id === where.id) ?? null),
    },
});

const servico = (prisma: ReturnType<typeof criarPrisma>) => new UsuarioService(prisma as never);

describe('UsuarioService: proteção do cargo ADMIN', () => {
    it('não-ADMIN não atribui o cargo ADMIN', async () => {
        const prisma = criarPrisma({ solicitante: SOCIO });
        await expect(servico(prisma).usuarioAtualiza('alvo', { cargoId: ADMIN.id }, 'eu'))
            .rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.usuario.update).not.toHaveBeenCalled();
    });

    it('não-ADMIN não cadastra usuário com o cargo ADMIN', async () => {
        const prisma = criarPrisma({ solicitante: SOCIO });
        await expect(servico(prisma).usuarioCadastrar({ email: 'a@b.c', username: 'a', cargoId: ADMIN.id }, 'eu'))
            .rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.usuario.create).not.toHaveBeenCalled();
    });

    it('não-ADMIN não troca a senha de um ADMIN', async () => {
        const prisma = criarPrisma({ alvo: ADMIN, solicitante: SOCIO });
        await expect(servico(prisma).usuarioAtualiza('alvo', { password: 'nova-senha' }, 'eu'))
            .rejects.toBeInstanceOf(ForbiddenException);
    });

    it('não-ADMIN não deleta um ADMIN', async () => {
        const prisma = criarPrisma({ alvo: ADMIN, solicitante: SOCIO });
        await expect(servico(prisma).usuarioDeletar('alvo', 'eu')).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.usuario.update).not.toHaveBeenCalled();
    });

    it('não remove o cargo do último ADMIN', async () => {
        const prisma = criarPrisma({ alvo: ADMIN, totalAdmins: 1 });
        await expect(servico(prisma).usuarioAtualiza('alvo', { cargoId: SOCIO.id }, 'eu'))
            .rejects.toBeInstanceOf(ConflictException);
    });

    it('não deleta o último ADMIN', async () => {
        const prisma = criarPrisma({ alvo: ADMIN, totalAdmins: 1 });
        await expect(servico(prisma).usuarioDeletar('alvo', 'eu')).rejects.toBeInstanceOf(ConflictException);
    });

    it('ADMIN troca o cargo quando há outro ADMIN', async () => {
        const prisma = criarPrisma({ alvo: ADMIN });
        await servico(prisma).usuarioAtualiza('alvo', { cargoId: SOCIO.id }, 'eu');
        expect(prisma.usuario.update).toHaveBeenCalled();
    });

    it('não-ADMIN com permissão altera usuário comum', async () => {
        const prisma = criarPrisma({ solicitante: SOCIO });
        await servico(prisma).usuarioAtualiza('alvo', { username: 'novo.nome' }, 'eu');
        expect(prisma.usuario.update).toHaveBeenCalled();
    });

    it('deletar desativa o usuário, sem apagar o registro', async () => {
        const prisma = criarPrisma();
        await servico(prisma).usuarioDeletar('alvo', 'eu');
        expect(prisma.usuario.update).toHaveBeenCalledWith({ where: { id: 'alvo' }, data: { ativo: false } });
        expect(prisma.usuario.delete).not.toHaveBeenCalled();
    });

    it('não desativa o próprio usuário', async () => {
        const prisma = criarPrisma();
        await expect(servico(prisma).usuarioDeletar('eu', 'eu')).rejects.toBeInstanceOf(ConflictException);
        expect(prisma.usuario.update).not.toHaveBeenCalled();
    });

    it('o último ADMIN conta só usuários ativos', async () => {
        const prisma = criarPrisma({ alvo: ADMIN, totalAdmins: 1 });
        await expect(servico(prisma).usuarioDeletar('alvo', 'eu')).rejects.toBeInstanceOf(ConflictException);
        expect(prisma.usuario.count).toHaveBeenCalledWith({ where: { ativo: true, cargo: { nome: CARGO_ADMIN } } });
    });

    it('reativa o usuário', async () => {
        const prisma = criarPrisma({ alvoAtivo: false });
        await servico(prisma).usuarioReativar('alvo', 'eu');
        expect(prisma.usuario.update).toHaveBeenCalledWith({ where: { id: 'alvo' }, data: { ativo: true } });
    });

    it('não-ADMIN não reativa um ADMIN', async () => {
        const prisma = criarPrisma({ alvo: ADMIN, solicitante: SOCIO, alvoAtivo: false });
        await expect(servico(prisma).usuarioReativar('alvo', 'eu')).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.usuario.update).not.toHaveBeenCalled();
    });

    it('resumo só traz usuários ativos', async () => {
        const prisma = criarPrisma();
        await servico(prisma).usuarioBuscarResumo();
        expect(prisma.usuario.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { ativo: true } }));
    });

    it('avisa quando o e-mail é de um usuário desativado', async () => {
        const prisma = criarPrisma();
        prisma.usuario.findUnique.mockResolvedValueOnce({ ativo: false } as never);
        await expect(servico(prisma).usuarioCadastrar({ email: 'a@b.c', username: 'a' }, 'eu'))
            .rejects.toThrow(/desativado/);
    });

    it('recusa cargo inexistente', async () => {
        const prisma = criarPrisma();
        await expect(servico(prisma).usuarioAtualiza('alvo', { cargoId: 99 }, 'eu'))
            .rejects.toBeInstanceOf(NotFoundException);
    });
});
