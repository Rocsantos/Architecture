/*
  Warnings:

  - You are about to drop the column `dataCriacao` on the `LinhaDoTempo` table. All the data in the column will be lost.
  - You are about to drop the column `ordemDeServicoId` on the `LinhaDoTempo` table. All the data in the column will be lost.
  - Added the required column `projetoId` to the `LinhaDoTempo` table without a default value.
  - Added the required column `tipoServicoId` to the `LinhaDoTempo` table without a default value.
    (ADR 013: a linha do tempo deixa de ser o checklist da OS e passa a ser do projeto. A tabela estava vazia
    no banco de desenvolvimento quando a migração foi escrita.)

*/
-- DropForeignKey
ALTER TABLE `LinhaDoTempo` DROP FOREIGN KEY `LinhaDoTempo_etapaId_fkey`;

-- DropForeignKey
ALTER TABLE `LinhaDoTempo` DROP FOREIGN KEY `LinhaDoTempo_ordemDeServicoId_fkey`;

-- DropIndex
DROP INDEX `LinhaDoTempo_etapaId_fkey` ON `LinhaDoTempo`;

-- DropIndex
DROP INDEX `LinhaDoTempo_ordemDeServicoId_etapaId_key` ON `LinhaDoTempo`;

-- AlterTable
ALTER TABLE `Etapa` ADD COLUMN `faseId` INTEGER NULL;

-- AlterTable
ALTER TABLE `LinhaDoTempo` DROP COLUMN `dataCriacao`,
    DROP COLUMN `ordemDeServicoId`,
    ADD COLUMN `ativo` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `atualizadoEm` DATETIME(3) NULL,
    ADD COLUMN `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `faseId` INTEGER NULL,
    ADD COLUMN `ordem` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `projetoId` INTEGER NOT NULL,
    ADD COLUMN `tipoServicoId` INTEGER NOT NULL,
    MODIFY `etapaId` INTEGER NULL,
    MODIFY `dataConclusao` DATE NULL;

-- AlterTable
ALTER TABLE `OrdemDeServico` ADD COLUMN `linhaDoTempoId` INTEGER NULL;

-- CreateTable
CREATE TABLE `EtapaConexao` (
    `origemId` INTEGER NOT NULL,
    `destinoId` INTEGER NOT NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`origemId`, `destinoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LinhaDoTempoConexao` (
    `origemId` INTEGER NOT NULL,
    `destinoId` INTEGER NOT NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`origemId`, `destinoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Fase` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(63) NOT NULL,
    `ordem` INTEGER NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `Fase_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `LinhaDoTempo_projetoId_etapaId_key` ON `LinhaDoTempo`(`projetoId`, `etapaId`);

-- AddForeignKey
ALTER TABLE `Etapa` ADD CONSTRAINT `Etapa_faseId_fkey` FOREIGN KEY (`faseId`) REFERENCES `Fase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EtapaConexao` ADD CONSTRAINT `EtapaConexao_origemId_fkey` FOREIGN KEY (`origemId`) REFERENCES `Etapa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EtapaConexao` ADD CONSTRAINT `EtapaConexao_destinoId_fkey` FOREIGN KEY (`destinoId`) REFERENCES `Etapa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_projetoId_fkey` FOREIGN KEY (`projetoId`) REFERENCES `Projeto`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_etapaId_fkey` FOREIGN KEY (`etapaId`) REFERENCES `Etapa`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_faseId_fkey` FOREIGN KEY (`faseId`) REFERENCES `Fase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempoConexao` ADD CONSTRAINT `LinhaDoTempoConexao_origemId_fkey` FOREIGN KEY (`origemId`) REFERENCES `LinhaDoTempo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempoConexao` ADD CONSTRAINT `LinhaDoTempoConexao_destinoId_fkey` FOREIGN KEY (`destinoId`) REFERENCES `LinhaDoTempo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_linhaDoTempoId_fkey` FOREIGN KEY (`linhaDoTempoId`) REFERENCES `LinhaDoTempo`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Editado à mão (ADR 013): o projeto passa a nascer na assinatura do contrato. Contrato já assinado
-- e ainda sem projeto recebe o projeto agora, com o título do contrato e a linha do tempo vazia
-- (os templates podem ser aplicados depois, na tela do projeto).
INSERT INTO `Projeto` (`contratoId`, `titulo`)
SELECT c.`id`, c.`titulo`
FROM `Contrato` c
JOIN `SituacaoContrato` s ON s.`id` = c.`situacaoContratoId`
WHERE s.`codigo` = 'ASSINADO'
  AND c.`ativo` = true
  AND NOT EXISTS (SELECT 1 FROM `Projeto` p WHERE p.`contratoId` = c.`id`);
