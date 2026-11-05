import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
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

    @ApiPropertyOptional({ description: 'ID da permissão associada', example: 1 })
    @IsOptional()
    @IsInt()
    permissaoId?: number;

    @ApiPropertyOptional({ description: 'ID da equipe associada', example: 1 })
    @IsOptional()
    @IsInt()
    equipeId?: number;
}

export class IUsuarioParcial extends PartialType(IUsuario) { }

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
                include: { permissao: true, equipe: true },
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

    async usuarioBuscarPorId(id: string) {
        const user = await this.prisma.usuario.findUnique({
            where: { id },
            include: { permissao: true, equipe: true },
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
            include: { permissao: true, equipe: true },
        });
    }

    async usuarioBuscarPorUsername(username: string) {
        return this.prisma.usuario.findUnique({
            where: { username },
            include: { permissao: true, equipe: true },
        });
    }

    async usuarioCadastrar(data: IUsuario) {
        const existingEmail = await this.prisma.usuario.findUnique({
            where: { email: data.email },
        });
        if (existingEmail) {
            throw new ConflictException('Email já está em uso.');
        }

        const existingUsername = await this.prisma.usuario.findUnique({
            where: { username: data.username },
        });
        if (existingUsername) {
            throw new ConflictException('Username já está em uso.');
        }

        const saltRounds = 10;
        const senhaHash = data.password ? await bcrypt.hash(data.password, saltRounds) : '';

        const user = await this.prisma.usuario.create({
            data: {
                email: data.email,
                username: data.username,
                password: senhaHash,
                permissaoId: data.permissaoId,
                equipeId: data.equipeId,
            },
            include: { permissao: true, equipe: true },
        });

        const { password: _password, ...resto } = user;
        return resto;
    }

    async usuarioAtualiza(id: string, data: IUsuarioParcial) {
        await this.usuarioBuscarPorId(id);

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

        const dadosAtualizacao: any = {
            ...(data.email && { email: data.email }),
            ...(data.username && { username: data.username }),
            ...(data.permissaoId !== undefined && { permissaoId: data.permissaoId }),
            ...(data.equipeId !== undefined && { equipeId: data.equipeId }),
        };

        if (data.password) {
            dadosAtualizacao.password = await bcrypt.hash(data.password, 10);
        }

        const atualizado = await this.prisma.usuario.update({
            where: { id },
            data: dadosAtualizacao,
            include: { permissao: true, equipe: true },
        });

        const { password: _password, ...resto } = atualizado;
        return resto;
    }

    async usuarioDeletar(id: string) {
        await this.usuarioBuscarPorId(id);
        await this.prisma.usuario.delete({
            where: { id },
        });
        return { message: 'Usuário deletado com sucesso.' };
    }
}
