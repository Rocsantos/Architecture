import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PessoaJuridicaService {
    constructor(private prisma: PrismaService) { }

    async create(data: any) {
        const existingPJ = await this.prisma.pessoaJuridica.findUnique({
            where: { cnpj: data.cnpj },
        });

        if (existingPJ) {
            throw new ConflictException('Pessoa Jurídica já cadastrada.');
        }

        const pj = await this.prisma.pessoaJuridica.create({
            data,
        });

        return pj;
    }

    async findAll() {
        return this.prisma.pessoaJuridica.findMany();
    }

    async findById(id: string) {
        const pj = await this.prisma.pessoaJuridica.findUnique({
            where: { id },
            include: {
                pf: true,
                cliente: true
            }
        });

        if (!pj) {
            throw new NotFoundException('Pessoa Jurídica não encontrada.');
        }

        return pj;
    }
}
