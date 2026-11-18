-- AlterTable
ALTER TABLE `AditivoContrato` ADD COLUMN `retratoId` INTEGER NULL;

-- AlterTable
ALTER TABLE `VersaoContrato` ADD COLUMN `retratoId` INTEGER NULL;

-- CreateTable
CREATE TABLE `RetratoContrato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contratanteNome` VARCHAR(255) NOT NULL,
    `contratanteDocumento` VARCHAR(14) NOT NULL,
    `contratanteRg` VARCHAR(40) NULL,
    `contratanteEstadoCivil` VARCHAR(20) NULL,
    `contratanteEmail` VARCHAR(255) NULL,
    `contratanteTelefone` VARCHAR(16) NULL,
    `representanteNome` VARCHAR(255) NULL,
    `representanteCpf` VARCHAR(14) NULL,
    `representanteRg` VARCHAR(40) NULL,
    `representanteCargo` VARCHAR(100) NULL,
    `imovelCep` CHAR(8) NOT NULL,
    `imovelEstado` CHAR(2) NOT NULL,
    `imovelCidade` VARCHAR(255) NOT NULL,
    `imovelBairro` VARCHAR(255) NOT NULL,
    `imovelLogradouro` VARCHAR(255) NOT NULL,
    `imovelNumero` VARCHAR(10) NOT NULL,
    `imovelComplemento` VARCHAR(255) NULL,
    `imovelTipo` VARCHAR(31) NULL,
    `imovelAreaTotal` DECIMAL(10, 2) NULL,
    `imovelAreaUtil` DECIMAL(10, 2) NULL,
    `proprietarioNome` VARCHAR(255) NULL,
    `proprietarioDocumento` VARCHAR(14) NULL,
    `proprietarioMeioContato` VARCHAR(31) NULL,
    `proprietarioContato` VARCHAR(255) NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RetratoTipoServico` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `retratoContratoId` INTEGER NOT NULL,
    `tipoServicoId` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(255) NOT NULL,
    `grupo` VARCHAR(100) NULL,
    `ordem` INTEGER NOT NULL,

    UNIQUE INDEX `RetratoTipoServico_retratoContratoId_tipoServicoId_key`(`retratoContratoId`, `tipoServicoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `AditivoContrato_retratoId_key` ON `AditivoContrato`(`retratoId`);

-- CreateIndex
CREATE UNIQUE INDEX `VersaoContrato_retratoId_key` ON `VersaoContrato`(`retratoId`);

-- AddForeignKey
ALTER TABLE `VersaoContrato` ADD CONSTRAINT `VersaoContrato_retratoId_fkey` FOREIGN KEY (`retratoId`) REFERENCES `RetratoContrato`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AditivoContrato` ADD CONSTRAINT `AditivoContrato_retratoId_fkey` FOREIGN KEY (`retratoId`) REFERENCES `RetratoContrato`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RetratoTipoServico` ADD CONSTRAINT `RetratoTipoServico_retratoContratoId_fkey` FOREIGN KEY (`retratoContratoId`) REFERENCES `RetratoContrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RetratoTipoServico` ADD CONSTRAINT `RetratoTipoServico_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Editado à mão (ADR 012): antes, marcar o tipo pai valia por todos os filhos (a sugestão de OS os expandia).
-- Com o checklist em árvore, o contrato guarda os filhos marcados. Os contratos existentes recebem os filhos
-- ativos dos pais já marcados, para a sugestão de OS continuar igual.
INSERT IGNORE INTO `ContratoTipoServico` (`contratoId`, `tipoServicoId`)
SELECT cts.`contratoId`, a.`servicoFilhoId`
FROM `ContratoTipoServico` cts
JOIN `TipoServicoAssociado` a ON a.`servicoPaiId` = cts.`tipoServicoId`
JOIN `TipoServico` t ON t.`id` = a.`servicoFilhoId` AND t.`ativo` = true;
