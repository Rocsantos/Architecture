import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UserService {
    constructor(private prisma: PrismaService) { }

    async create(data: any) {
        const existingUser = await this.prisma
            .uSUARIO.findUnique({
                where: { email: data.email },
            });

        if (existingUser) {
            throw new ConflictException('Email já está em uso.');
        }

        const existingUsername = await this.prisma
            .uSUARIO.findUnique({
                where: { username: data.username },
            });

        if (existingUsername) {
            throw new ConflictException('Username já está em uso.');
        }

        const saltRounds = 10;
        const password = await bcrypt.hash(data.password, saltRounds);

        const user = await this.prisma.uSUARIO.create({
            data: {
                username: data.username,
                email: data.email,
                password,
            },
        });

        const { password: _, ...result } = user;
        return result;
    }

    async findAll() {
        const users = await this.prisma.uSUARIO.findMany();
        return users.map((user: any) => {
            const { password, ...result } = user;
            return result;
        });
    }

    async findOne(id: string) {
        const user = await this.prisma.uSUARIO.findUnique({
            where: { id },
        });
        if (!user) {
            throw new NotFoundException('Usuário não encontrado.');
        }
        const { password, ...result } = user;
        return result;
    }

    async findByEmail(email: string) {
        return this.prisma.uSUARIO.findUnique({
            where: { email },
        });
    }

    async findByUsername(username: string) {
        return this.prisma.uSUARIO.findUnique({
            where: { username },
        });
    }

    async remove(id: string) {
        try {
            await this.prisma.uSUARIO.delete({
                where: { id },
            });
            return { message: 'Usuário deletado com sucesso.' };
        } catch (error) {
            throw new NotFoundException('Usuário não encontrado.');
        }
    }
}
