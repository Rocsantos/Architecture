import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
	constructor(private prisma: PrismaService) { }

	async create(data: any) {
		const existingUser = await this.prisma.usuario.findUnique({
			where: { email: data.email },
		});

		if (existingUser) {
			throw new ConflictException('Email já está em uso.');
		}

		const saltRounds = 10;
		const senha_hash = await bcrypt.hash(data.senha, saltRounds);

		const user = await this.prisma.usuario.create({
			data: {
				nome: data.nome,
				email: data.email,
				senha_hash,
			},
		});

		const { senha_hash: _, ...result } = user;
		return result;
	}

	async findAll() {
		const users = await this.prisma.usuario.findMany();
		return users.map((user: any) => {
			const { senha_hash, ...result } = user;
			return result;
		});
	}

	async findOne(id: string) {
		const user = await this.prisma.usuario.findUnique({
			where: { id },
		});
		if (!user) {
			throw new NotFoundException('Usuário não encontrado.');
		}
		const { senha_hash, ...result } = user;
		return result;
	}

	async findByEmail(email: string) {
		return this.prisma.usuario.findUnique({
			where: { email },
		});
	}

	async remove(id: string) {
		try {
			await this.prisma.usuario.delete({
				where: { id },
			});
			return { message: 'Usuário deletado com sucesso.' };
		} catch (error) {
			throw new NotFoundException('Usuário não encontrado.');
		}
	}
}
