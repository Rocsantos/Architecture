/*
  Warnings:

  - You are about to drop the `Endereco` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ImovelCliente` table. If the table is not empty, all the data it contains will be lost.
    (Preservado: cada ImovelCliente vira um Imovel com o mesmo id e o endereço embutido, e o vínculo vira
    uma linha de ClienteImovel. Contrato.imovelId, OrdemDeServico.imovelId e DocumentoImovel.imovelId
    continuam apontando para o mesmo imóvel.)

*/
-- DropForeignKey
ALTER TABLE `Contrato` DROP FOREIGN KEY `Contrato_imovelId_fkey`;

-- DropForeignKey
ALTER TABLE `DocumentoImovel` DROP FOREIGN KEY `DocumentoImovel_imovelId_fkey`;

-- DropForeignKey
ALTER TABLE `ImovelCliente` DROP FOREIGN KEY `ImovelCliente_clienteId_fkey`;

-- DropForeignKey
ALTER TABLE `ImovelCliente` DROP FOREIGN KEY `ImovelCliente_enderecoId_fkey`;

-- DropForeignKey
ALTER TABLE `OrdemDeServico` DROP FOREIGN KEY `OrdemDeServico_imovelId_fkey`;

-- DropIndex
DROP INDEX `Contrato_imovelId_fkey` ON `Contrato`;

-- DropIndex
DROP INDEX `OrdemDeServico_imovelId_fkey` ON `OrdemDeServico`;

-- AlterTable
ALTER TABLE `PessoaFisica` ADD COLUMN `contato` VARCHAR(255) NULL,
    ADD COLUMN `meioContatoId` INTEGER NULL;

-- AlterTable
ALTER TABLE `PessoaJuridica` ADD COLUMN `meioContatoId` INTEGER NULL;

-- CreateTable
CREATE TABLE `Imovel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tipoImovelId` INTEGER NULL,
    `cep` CHAR(8) NOT NULL,
    `estado` CHAR(2) NOT NULL,
    `cidade` VARCHAR(255) NOT NULL,
    `bairro` VARCHAR(255) NOT NULL,
    `logradouro` VARCHAR(255) NOT NULL,
    `numero` VARCHAR(10) NOT NULL,
    `complemento` VARCHAR(255) NULL,
    `areaTotal` DECIMAL(10, 2) NULL,
    `areaUtil` DECIMAL(10, 2) NULL,
    `proprietarioPfId` INTEGER NULL,
    `proprietarioPjId` INTEGER NULL,
    `proprietarioMeioContatoId` INTEGER NULL,
    `proprietarioContato` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ClienteImovel` (
    `clienteId` INTEGER NOT NULL,
    `imovelId` INTEGER NOT NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`clienteId`, `imovelId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TipoImovel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(31) NOT NULL,

    UNIQUE INDEX `TipoImovel_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Editado à mão (ADR 011): o imóvel herda o id do ImovelCliente, para que contratos, OS e documentos
-- continuem no mesmo imóvel. O tipo fica vazio até alguém editar. O imóvel fica inativo se o vínculo
-- ou o endereço estavam inativos.
INSERT INTO `Imovel` (`id`, `cep`, `estado`, `cidade`, `bairro`, `logradouro`, `numero`, `complemento`, `ativo`, `criadoEm`, `atualizadoEm`)
SELECT ic.`id`, e.`cep`, e.`estado`, e.`cidade`, e.`bairro`, e.`logradouro`, e.`numero`, e.`complemento`,
       (ic.`ativo` AND e.`ativo`), e.`criadoEm`, e.`atualizadoEm`
FROM `ImovelCliente` ic
JOIN `Endereco` e ON e.`id` = ic.`enderecoId`;

-- Editado à mão (ADR 011): o vínculo 1:N vira uma linha do vínculo N:N
INSERT INTO `ClienteImovel` (`clienteId`, `imovelId`)
SELECT `clienteId`, `id` FROM `ImovelCliente`;

-- DropTable
DROP TABLE `ImovelCliente`;

-- DropTable
DROP TABLE `Endereco`;

-- AddForeignKey
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PessoaFisica` ADD CONSTRAINT `PessoaFisica_meioContatoId_fkey` FOREIGN KEY (`meioContatoId`) REFERENCES `MeioContato`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PessoaJuridica` ADD CONSTRAINT `PessoaJuridica_meioContatoId_fkey` FOREIGN KEY (`meioContatoId`) REFERENCES `MeioContato`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoImovel` ADD CONSTRAINT `DocumentoImovel_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Imovel` ADD CONSTRAINT `Imovel_tipoImovelId_fkey` FOREIGN KEY (`tipoImovelId`) REFERENCES `TipoImovel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Imovel` ADD CONSTRAINT `Imovel_proprietarioPfId_fkey` FOREIGN KEY (`proprietarioPfId`) REFERENCES `PessoaFisica`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Imovel` ADD CONSTRAINT `Imovel_proprietarioPjId_fkey` FOREIGN KEY (`proprietarioPjId`) REFERENCES `PessoaJuridica`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Imovel` ADD CONSTRAINT `Imovel_proprietarioMeioContatoId_fkey` FOREIGN KEY (`proprietarioMeioContatoId`) REFERENCES `MeioContato`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClienteImovel` ADD CONSTRAINT `ClienteImovel_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClienteImovel` ADD CONSTRAINT `ClienteImovel_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
