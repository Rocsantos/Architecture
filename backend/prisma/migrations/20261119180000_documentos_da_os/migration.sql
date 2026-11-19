/*
  Warnings:

  - Added the required column `categoriaId` to the `DocumentoOS` table without a default value.
    (ADR 014: a tabela estava vazia no banco de desenvolvimento quando a migração foi escrita. As categorias
    ENTRADA, SAIDA e REVISAO entram pelo seed.)

*/
-- AlterTable
ALTER TABLE `DocumentoOS` ADD COLUMN `atualizadoEm` DATETIME(3) NULL,
    ADD COLUMN `categoriaId` INTEGER NOT NULL,
    ADD COLUMN `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `enviadoPorId` VARCHAR(36) NULL,
    ADD COLUMN `observacao` VARCHAR(500) NULL;

-- AlterTable
ALTER TABLE `OrdemDeServico` ADD COLUMN `exigeDocumento` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `CategoriaDocumentoOS` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `codigo` VARCHAR(31) NOT NULL,
    `nome` VARCHAR(63) NOT NULL,

    UNIQUE INDEX `CategoriaDocumentoOS_codigo_key`(`codigo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `DocumentoOS` ADD CONSTRAINT `DocumentoOS_categoriaId_fkey` FOREIGN KEY (`categoriaId`) REFERENCES `CategoriaDocumentoOS`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
