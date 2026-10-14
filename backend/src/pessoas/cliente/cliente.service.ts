import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PessoaFisicaService } from '../pessoaFisica/pessoaFisica.service.js';
import { PessoaJuridicaService } from '../pessoaJuridica/pessoaJuridica.service.js';
import type { ICliente } from './cliente.interface.js';
import type { IPessoaJuridica } from '../pessoaJuridica/pessoaJuridica.interface.js';

@Injectable()
export class ClienteService {
    constructor(
        private prisma: PrismaService,
        private readonly pessoaFisicaService: PessoaFisicaService,
        private readonly pessoaJuridicaService: PessoaJuridicaService,
    ) { }

    async create(cliente: ICliente) {
        const existingCliente = await this.prisma.cliente.findFirst({
            where: {
                OR: [
                    { PF: { cpf: cliente.pf?.cpf } },
                    { PJ: { cnpj: cliente.pj?.cnpj } }
                ]
            }
        });

        if (existingCliente) {
            throw new ConflictException('Cliente já cadastrado.');
        }

        const newPF = await this.pessoaFisicaService.create(cliente.pf);
        const newPJ = await this.pessoaJuridicaService.create(cliente.pj);

        const newCliente = await this.prisma.cliente.create({
            data: {
                email: cliente.email,
                pfId: newPF.id,
                pjId: newPJ.id ?? null,
            }
        });

        return newCliente;
    }

    async findAll() {
        return await this.prisma.cliente.findMany();
    }

    async findByCPF(cpf: string) {
        const existingCliente = await this.prisma.cliente.findFirst({
            where: {
                PF: {
                    cpf: cpf
                }
            },
            include: {
                PF: true,
                PJ: true
            }
        });

        if (!existingCliente) {
            throw new NotFoundException('Cliente não encontrado.');
        }

        return existingCliente;
    }
}
