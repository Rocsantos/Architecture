import { Injectable, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CARGO_ADMIN } from '../../auth/permissao.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IUsuario {
    @ApiProperty({ description: 'E-mail do usuário', example: 'maria@escritorio.com.br' })
    @IsEmail()
    @MaxLength(255)
    email!: string;

    @ApiProperty({ description: 'Nome de usuário único', example: 'maria.silva' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    username!: string;

    @ApiPropertyOptional({ description: 'Senha do usuário (mínimo 8 caracteres)', example: 'senha-secreta' })
    @IsOptional()
    @IsString()
    @MinLength(8)
    password?: string;

    @ApiPropertyOptional({ description: 'ID do cargo. Nulo deixa o usuário sem acesso', example: 1 })
    @IsOptional()
    @IsInt()
    cargoId?: number | null;

    @ApiPropertyOptional({ description: 'ID da equipe associada', example: 1 })
    @IsOptional()
    @IsInt()
    equipeId?: number;
}

export class IUsuarioParcial extends PartialType(IUsuario) { }

const INCLUDE_USUARIO = {
    cargo: { include: { permissoes: { include: { permissao: true } } } },
    equipe: true,
} as const;

@Injectable()
export class UsuarioService {
    constructor(private readonly prisma: PrismaService) { }

    async usuarioBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, usuarios] = await Promise.all([
            this.prisma.usuario.count(),
            this.prisma.usuario.findMany({
                skip,
                take: tamanho,
                orderBy: [{ ativo: 'desc' }, { username: 'asc' }],
                include: INCLUDE_USUARIO,
            }),
        ]);

        const dataSemSenha = usuarios.map((user: any) => {
            const { password: _password, ...resto } = user;
            return resto;
        });

        return {
            total,
            pagina,
            tamanho,
            usuarios: dataSemSenha,
        };
    }

    /** Lista auxiliar dos formulários: só usuários ativos, com id, nome e e-mail. */
    async usuarioBuscarResumo(pagina: number = 1, tamanho: number = 10) {
        const [total, usuarios] = await Promise.all([
            this.prisma.usuario.count({ where: { ativo: true } }),
            this.prisma.usuario.findMany({
                where: { ativo: true },
                skip: (pagina - 1) * tamanho,
                take: tamanho,
                orderBy: { username: 'asc' },
                select: { id: true, username: true, email: true },
            }),
        ]);
        return { total, pagina, tamanho, usuarios };
    }

    async usuarioBuscarPorId(id: string) {
        const user = await this.prisma.usuario.findUnique({
            where: { id },
            include: INCLUDE_USUARIO,
        });

        if (!user) {
            throw new NotFoundException(`Usuário com ID ${id} não encontrado.`);
        }

        const { password: _password, ...resto } = user;
        return resto;
    }

    async usuarioBuscarPorEmail(email: string) {
        return this.prisma.usuario.findUnique({
            where: { email },
            include: INCLUDE_USUARIO,
        });
    }

    async usuarioBuscarPorUsername(username: string) {
        return this.prisma.usuario.findUnique({
            where: { username },
            include: INCLUDE_USUARIO,
        });
    }

    async usuarioCadastrar(data: IUsuario, solicitanteId?: string) {
        const existingEmail = await this.prisma.usuario.findUnique({
            where: { email: data.email },
        });
        if (existingEmail) {
            throw new ConflictException(this.mensagemEmUso('Email', existingEmail.ativo));
        }

        const existingUsername = await this.prisma.usuario.findUnique({
            where: { username: data.username },
        });
        if (existingUsername) {
            throw new ConflictException(this.mensagemEmUso('Username', existingUsername.ativo));
        }

        const novoCargoEhAdmin = await this.cargoInformadoEhAdmin(data.cargoId);
        if (novoCargoEhAdmin) await this.exigirSolicitanteAdmin(solicitanteId);

        const saltRounds = 10;
        const senhaHash = data.password ? await bcrypt.hash(data.password, saltRounds) : '';

        const user = await this.prisma.usuario.create({
            data: {
                email: data.email,
                username: data.username,
                password: senhaHash,
                cargoId: data.cargoId,
                equipeId: data.equipeId,
            },
            include: INCLUDE_USUARIO,
        });

        const { password: _password, ...resto } = user;
        return resto;
    }

    async usuarioAtualiza(id: string, data: IUsuarioParcial, solicitanteId?: string) {
        const alvo = await this.usuarioBuscarPorId(id);

        if (data.email) {
            const existingEmail = await this.prisma.usuario.findUnique({
                where: { email: data.email },
            });
            if (existingEmail && existingEmail.id !== id) {
                throw new ConflictException('Email já está em uso por outro usuário.');
            }
        }

        if (data.username) {
            const existingUsername = await this.prisma.usuario.findUnique({
                where: { username: data.username },
            });
            if (existingUsername && existingUsername.id !== id) {
                throw new ConflictException('Username já está em uso por outro usuário.');
            }
        }

        const alvoEhAdmin = alvo.cargo?.nome === CARGO_ADMIN;
        const novoCargoEhAdmin = await this.cargoInformadoEhAdmin(data.cargoId);
        if (alvoEhAdmin || novoCargoEhAdmin) await this.exigirSolicitanteAdmin(solicitanteId);
        if (alvoEhAdmin && alvo.ativo && data.cargoId !== undefined && !novoCargoEhAdmin) await this.recusarSeUltimoAdmin();

        const dadosAtualizacao: any = {
            ...(data.email && { email: data.email }),
            ...(data.username && { username: data.username }),
            ...(data.cargoId !== undefined && { cargoId: data.cargoId }),
            ...(data.equipeId !== undefined && { equipeId: data.equipeId }),
        };

        if (data.password) {
            dadosAtualizacao.password = await bcrypt.hash(data.password, 10);
        }

        const atualizado = await this.prisma.usuario.update({
            where: { id },
            data: dadosAtualizacao,
            include: INCLUDE_USUARIO,
        });

        const { password: _password, ...resto } = atualizado;
        return resto;
    }

    /** Desativa o usuário. As OS e os documentos dele continuam com o vínculo. */
    async usuarioDeletar(id: string, solicitanteId?: string) {
        if (id === solicitanteId) {
            throw new ConflictException('Você não pode desativar o próprio usuário.');
        }
        const alvo = await this.usuarioBuscarPorId(id);
        if (alvo.cargo?.nome === CARGO_ADMIN) {
            await this.exigirSolicitanteAdmin(solicitanteId);
            if (alvo.ativo) await this.recusarSeUltimoAdmin();
        }
        await this.prisma.usuario.update({ where: { id }, data: { ativo: false } });
        return { message: 'Usuário desativado com sucesso.' };
    }

    async usuarioReativar(id: string, solicitanteId?: string) {
        const alvo = await this.usuarioBuscarPorId(id);
        if (alvo.cargo?.nome === CARGO_ADMIN) await this.exigirSolicitanteAdmin(solicitanteId);
        await this.prisma.usuario.update({ where: { id }, data: { ativo: true } });
        return { message: 'Usuário reativado com sucesso.' };
    }

    private mensagemEmUso(campo: string, ativo: boolean) {
        return ativo
            ? `${campo} já está em uso.`
            : `${campo} já está em uso por um usuário desativado. Reative-o na tela Equipe.`;
    }

    /** Confere se o cargo informado existe e está ativo, e indica se é o cargo ADMIN. */
    private async cargoInformadoEhAdmin(cargoId?: number | null): Promise<boolean> {
        if (cargoId === undefined || cargoId === null) return false;
        const cargo = await this.prisma.cargo.findFirst({ where: { id: cargoId, ativo: true } });
        if (!cargo) {
            throw new NotFoundException(`Cargo com ID ${cargoId} não encontrado.`);
        }
        return cargo.nome === CARGO_ADMIN;
    }

    /** Impede que quem só tem permissão em USUARIO assuma uma conta ADMIN ou conceda esse cargo. */
    private async exigirSolicitanteAdmin(solicitanteId?: string) {
        const solicitante = solicitanteId
            ? await this.prisma.usuario.findUnique({ where: { id: solicitanteId }, select: { cargo: { select: { nome: true } } } })
            : null;
        if (solicitante?.cargo?.nome !== CARGO_ADMIN) {
            throw new ForbiddenException(`Apenas o cargo ${CARGO_ADMIN} pode realizar esta alteração.`);
        }
    }

    private async recusarSeUltimoAdmin() {
        const total = await this.prisma.usuario.count({ where: { ativo: true, cargo: { nome: CARGO_ADMIN } } });
        if (total <= 1) {
            throw new ConflictException(`O sistema precisa de ao menos um usuário com o cargo ${CARGO_ADMIN}.`);
        }
    }
}
