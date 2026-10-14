import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PessoaFisicaService {
    constructor(private prisma: PrismaService) { }

    async create(data: any) {
        const existingPF = await this.prisma.pessoaFisica.findUnique({
            where: { cpf: data.cpf },
        });

        if (existingPF) {
            throw new ConflictException('Pessoa Física já cadastrada.');
        }

        const pf = await this.prisma.pessoaFisica.create({
            data,
        });

        return pf;
    }

    async findAll() {
        return this.prisma.pessoaFisica.findMany();
    }

    async findById(id: string) {
        const pf = await this.prisma.pessoaFisica.findUnique({
            where: { id },
            include: {
                estadocivil: true,
                cliente: true,
                rg: true
            }
        });

        if (!pf) {
            throw new NotFoundException('Pessoa Física não encontrada.');
        }

        return pf;
    }

    async findByCPF(cpf: string) {
        const pf = await this.prisma.pessoaFisica.findUnique({
            where: { cpf },
            include: {
                estadocivil: true,
                cliente: true,
                rg: true
            }
        });

        if (!pf) {
            throw new NotFoundException('Pessoa Física não encontrada.');
        }

        return pf;
    }
}
