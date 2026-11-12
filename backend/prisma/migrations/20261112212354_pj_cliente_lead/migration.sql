/*
  Warnings:

  - You are about to drop the column `pjId` on the `Cliente` table. All the data in the column will be lost.
    (Preservado: copiado para ClientePessoaJuridica e Contrato.pjId antes do DROP.)
  - You are about to drop the column `copiaInscricao` on the `PessoaJuridica` table. All the data in the column will be lost.
  - You are about to drop the column `inscricaoMunicipal` on the `PessoaJuridica` table. All the data in the column will be lost.
    (Pedido no plano: a inscrição municipal sai do escopo e dá lugar ao contrato social.)

*/
-- DropForeignKey
ALTER TABLE `Cliente` DROP FOREIGN KEY `Cliente_pfId_fkey`;

-- DropForeignKey
ALTER TABLE `Cliente` DROP FOREIGN KEY `Cliente_pjId_fkey`;

-- DropForeignKey
ALTER TABLE `PessoaJuridica` DROP FOREIGN KEY `PessoaJuridica_representanteId_fkey`;

-- DropIndex
DROP INDEX `Cliente_pjId_key` ON `Cliente`;

-- DropIndex
DROP INDEX `PessoaJuridica_representanteId_key` ON `PessoaJuridica`;

-- CreateTable
CREATE TABLE `ClientePessoaJuridica` (
    `clienteId` INTEGER NOT NULL,
    `pjId` INTEGER NOT NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`clienteId`, `pjId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Editado à mão (ADR 010): o vínculo 1:1 Cliente.pjId vira uma linha do vínculo N:N
INSERT INTO `ClientePessoaJuridica` (`clienteId`, `pjId`)
SELECT `id`, `pjId` FROM `Cliente` WHERE `pjId` IS NOT NULL;

-- AlterTable
ALTER TABLE `Contrato` ADD COLUMN `pjId` INTEGER NULL;

-- Editado à mão (ADR 010): o contrato de cliente com PJ saía em nome da empresa (a mesclagem usava a razão social)
UPDATE `Contrato` c
JOIN `Cliente` cl ON cl.`id` = c.`clienteId`
SET c.`pjId` = cl.`pjId`
WHERE cl.`pjId` IS NOT NULL;

-- AlterTable
ALTER TABLE `Cliente` DROP COLUMN `pjId`,
    MODIFY `pfId` INTEGER NULL,
    MODIFY `email` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `PessoaJuridica` DROP COLUMN `copiaInscricao`,
    DROP COLUMN `inscricaoMunicipal`,
    ADD COLUMN `contato` VARCHAR(255) NULL,
    ADD COLUMN `contatoNome` VARCHAR(255) NULL,
    ADD COLUMN `contratoSocial` VARCHAR(31) NULL,
    ADD COLUMN `copiaContratoSocial` BOOLEAN NOT NULL DEFAULT false,
    MODIFY `representanteId` INTEGER NULL;

-- CreateTable
CREATE TABLE `Lead` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(63) NOT NULL,
    `email` VARCHAR(255) NULL,
    `celular` CHAR(16) NULL,
    `meioContatoId` INTEGER NOT NULL,
    `ultimoContatoEm` DATE NOT NULL,
    `clienteId` INTEGER NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `Lead_clienteId_key`(`clienteId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MeioContato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(31) NOT NULL,

    UNIQUE INDEX `MeioContato_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_pjId_fkey` FOREIGN KEY (`pjId`) REFERENCES `PessoaJuridica`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cliente` ADD CONSTRAINT `Cliente_pfId_fkey` FOREIGN KEY (`pfId`) REFERENCES `PessoaFisica`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClientePessoaJuridica` ADD CONSTRAINT `ClientePessoaJuridica_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClientePessoaJuridica` ADD CONSTRAINT `ClientePessoaJuridica_pjId_fkey` FOREIGN KEY (`pjId`) REFERENCES `PessoaJuridica`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Lead` ADD CONSTRAINT `Lead_meioContatoId_fkey` FOREIGN KEY (`meioContatoId`) REFERENCES `MeioContato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Lead` ADD CONSTRAINT `Lead_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PessoaJuridica` ADD CONSTRAINT `PessoaJuridica_representanteId_fkey` FOREIGN KEY (`representanteId`) REFERENCES `PessoaFisica`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
