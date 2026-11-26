-- ADR 016: contrato com vários imóveis, tipos de serviço por imóvel, linha do tempo por imóvel e briefing.
-- Editada à mão para preservar os dados: o imóvel único do contrato vira o primeiro imóvel dele,
-- os tipos marcados passam a ser desse imóvel, e o retrato ganha uma linha de imóvel com o que já guardava.

-- ---------------------------------------------------------------------------
-- Contrato -> ContratoImovel
-- ---------------------------------------------------------------------------
CREATE TABLE `ContratoImovel` (
    `contratoId` INTEGER NOT NULL,
    `imovelId` INTEGER NOT NULL,
    `ordem` INTEGER NOT NULL,

    PRIMARY KEY (`contratoId`, `imovelId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `ContratoImovel` (`contratoId`, `imovelId`, `ordem`)
SELECT `id`, `imovelId`, 1 FROM `Contrato`;

-- Os tipos marcados passam a ser do imóvel do contrato
ALTER TABLE `ContratoTipoServico` ADD COLUMN `imovelId` INTEGER NULL;

UPDATE `ContratoTipoServico` cts
JOIN `Contrato` c ON c.`id` = cts.`contratoId`
SET cts.`imovelId` = c.`imovelId`;

ALTER TABLE `ContratoTipoServico` MODIFY `imovelId` INTEGER NOT NULL,
    DROP PRIMARY KEY,
    ADD PRIMARY KEY (`contratoId`, `imovelId`, `tipoServicoId`);

-- ---------------------------------------------------------------------------
-- LinhaDoTempo: o imóvel da etapa
-- ---------------------------------------------------------------------------
ALTER TABLE `LinhaDoTempo` DROP FOREIGN KEY `LinhaDoTempo_projetoId_fkey`;
DROP INDEX `LinhaDoTempo_projetoId_etapaId_key` ON `LinhaDoTempo`;
ALTER TABLE `LinhaDoTempo` ADD COLUMN `imovelId` INTEGER NULL;

UPDATE `LinhaDoTempo` l
JOIN `Projeto` p ON p.`id` = l.`projetoId`
JOIN `Contrato` c ON c.`id` = p.`contratoId`
SET l.`imovelId` = c.`imovelId`;

CREATE UNIQUE INDEX `LinhaDoTempo_projetoId_imovelId_etapaId_key` ON `LinhaDoTempo`(`projetoId`, `imovelId`, `etapaId`);
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_projetoId_fkey` FOREIGN KEY (`projetoId`) REFERENCES `Projeto`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- RetratoContrato -> RetratoImovel
-- ---------------------------------------------------------------------------
CREATE TABLE `RetratoImovel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `retratoContratoId` INTEGER NOT NULL,
    `imovelId` INTEGER NOT NULL,
    `ordem` INTEGER NOT NULL,
    `cep` CHAR(8) NOT NULL,
    `estado` CHAR(2) NOT NULL,
    `cidade` VARCHAR(255) NOT NULL,
    `bairro` VARCHAR(255) NOT NULL,
    `logradouro` VARCHAR(255) NOT NULL,
    `numero` VARCHAR(10) NOT NULL,
    `complemento` VARCHAR(255) NULL,
    `tipo` VARCHAR(31) NULL,
    `areaTotal` DECIMAL(10, 2) NULL,
    `areaUtil` DECIMAL(10, 2) NULL,
    `proprietarioNome` VARCHAR(255) NULL,
    `proprietarioDocumento` VARCHAR(14) NULL,
    `proprietarioMeioContato` VARCHAR(31) NULL,
    `proprietarioContato` VARCHAR(255) NULL,

    UNIQUE INDEX `RetratoImovel_retratoContratoId_imovelId_key`(`retratoContratoId`, `imovelId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Cada retrato é de uma versão ou de um aditivo: o imóvel vem do contrato deles
INSERT INTO `RetratoImovel` (
    `retratoContratoId`, `imovelId`, `ordem`, `cep`, `estado`, `cidade`, `bairro`, `logradouro`, `numero`, `complemento`,
    `tipo`, `areaTotal`, `areaUtil`, `proprietarioNome`, `proprietarioDocumento`, `proprietarioMeioContato`, `proprietarioContato`
)
SELECT r.`id`, c.`imovelId`, 1, r.`imovelCep`, r.`imovelEstado`, r.`imovelCidade`, r.`imovelBairro`, r.`imovelLogradouro`,
    r.`imovelNumero`, r.`imovelComplemento`, r.`imovelTipo`, r.`imovelAreaTotal`, r.`imovelAreaUtil`, r.`proprietarioNome`,
    r.`proprietarioDocumento`, r.`proprietarioMeioContato`, r.`proprietarioContato`
FROM `RetratoContrato` r
JOIN (
    SELECT `retratoId`, `contratoId` FROM `VersaoContrato` WHERE `retratoId` IS NOT NULL
    UNION ALL
    SELECT `retratoId`, `contratoId` FROM `AditivoContrato` WHERE `retratoId` IS NOT NULL
) origem ON origem.`retratoId` = r.`id`
JOIN `Contrato` c ON c.`id` = origem.`contratoId`;

-- Os tipos do retrato passam a ser do imóvel do retrato
ALTER TABLE `RetratoTipoServico` DROP FOREIGN KEY `RetratoTipoServico_retratoContratoId_fkey`;
DROP INDEX `RetratoTipoServico_retratoContratoId_tipoServicoId_key` ON `RetratoTipoServico`;
ALTER TABLE `RetratoTipoServico` ADD COLUMN `retratoImovelId` INTEGER NULL;

UPDATE `RetratoTipoServico` t
JOIN `RetratoImovel` i ON i.`retratoContratoId` = t.`retratoContratoId`
SET t.`retratoImovelId` = i.`id`;

ALTER TABLE `RetratoTipoServico` DROP COLUMN `retratoContratoId`,
    MODIFY `retratoImovelId` INTEGER NOT NULL;
CREATE UNIQUE INDEX `RetratoTipoServico_retratoImovelId_tipoServicoId_key` ON `RetratoTipoServico`(`retratoImovelId`, `tipoServicoId`);

ALTER TABLE `RetratoContrato` DROP COLUMN `imovelAreaTotal`,
    DROP COLUMN `imovelAreaUtil`,
    DROP COLUMN `imovelBairro`,
    DROP COLUMN `imovelCep`,
    DROP COLUMN `imovelCidade`,
    DROP COLUMN `imovelComplemento`,
    DROP COLUMN `imovelEstado`,
    DROP COLUMN `imovelLogradouro`,
    DROP COLUMN `imovelNumero`,
    DROP COLUMN `imovelTipo`,
    DROP COLUMN `proprietarioContato`,
    DROP COLUMN `proprietarioDocumento`,
    DROP COLUMN `proprietarioMeioContato`,
    DROP COLUMN `proprietarioNome`;

-- ---------------------------------------------------------------------------
-- Contrato: sai o imóvel único, entra o briefing de origem
-- ---------------------------------------------------------------------------
ALTER TABLE `Contrato` DROP FOREIGN KEY `Contrato_imovelId_fkey`;
DROP INDEX `Contrato_imovelId_fkey` ON `Contrato`;
ALTER TABLE `Contrato` DROP COLUMN `imovelId`,
    ADD COLUMN `briefingId` INTEGER NULL;

-- ---------------------------------------------------------------------------
-- Briefing
-- ---------------------------------------------------------------------------
CREATE TABLE `TipoCampoBriefing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `codigo` VARCHAR(31) NOT NULL,
    `nome` VARCHAR(63) NOT NULL,

    UNIQUE INDEX `TipoCampoBriefing_codigo_key`(`codigo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ModeloBriefing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titulo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(255) NULL,
    `tipoServicoId` INTEGER NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `ModeloBriefing_titulo_key`(`titulo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `CampoModeloBriefing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `modeloBriefingId` INTEGER NOT NULL,
    `paiId` INTEGER NULL,
    `tipoCampoId` INTEGER NOT NULL,
    `rotulo` VARCHAR(100) NOT NULL,
    `chave` VARCHAR(63) NOT NULL,
    `ajuda` VARCHAR(255) NULL,
    `obrigatorio` BOOLEAN NOT NULL DEFAULT false,
    `comQuantidade` BOOLEAN NOT NULL DEFAULT false,
    `opcoes` JSON NULL,
    `ordem` INTEGER NOT NULL,

    UNIQUE INDEX `CampoModeloBriefing_modeloBriefingId_chave_key`(`modeloBriefingId`, `chave`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Briefing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `modeloBriefingId` INTEGER NOT NULL,
    `clienteId` INTEGER NULL,
    `leadId` INTEGER NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `data` DATE NOT NULL,
    `documentoId` INTEGER NULL,
    `criadoPorId` VARCHAR(36) NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `Briefing_documentoId_key`(`documentoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `CampoBriefing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `briefingId` INTEGER NOT NULL,
    `paiId` INTEGER NULL,
    `tipoCampoId` INTEGER NOT NULL,
    `rotulo` VARCHAR(100) NOT NULL,
    `chave` VARCHAR(63) NOT NULL,
    `ajuda` VARCHAR(255) NULL,
    `obrigatorio` BOOLEAN NOT NULL DEFAULT false,
    `comQuantidade` BOOLEAN NOT NULL DEFAULT false,
    `opcoes` JSON NULL,
    `ordem` INTEGER NOT NULL,

    UNIQUE INDEX `CampoBriefing_briefingId_chave_key`(`briefingId`, `chave`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RespostaBriefing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `briefingId` INTEGER NOT NULL,
    `campoId` INTEGER NOT NULL,
    `instancia` INTEGER NOT NULL DEFAULT 0,
    `valor` JSON NOT NULL,
    `imovelId` INTEGER NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `RespostaBriefing_campoId_instancia_key`(`campoId`, `instancia`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Chaves estrangeiras
-- ---------------------------------------------------------------------------
ALTER TABLE `ContratoImovel` ADD CONSTRAINT `ContratoImovel_contratoId_fkey` FOREIGN KEY (`contratoId`) REFERENCES `Contrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `ContratoImovel` ADD CONSTRAINT `ContratoImovel_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `ContratoTipoServico` ADD CONSTRAINT `ContratoTipoServico_contratoId_imovelId_fkey` FOREIGN KEY (`contratoId`, `imovelId`) REFERENCES `ContratoImovel`(`contratoId`, `imovelId`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `RetratoImovel` ADD CONSTRAINT `RetratoImovel_retratoContratoId_fkey` FOREIGN KEY (`retratoContratoId`) REFERENCES `RetratoContrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `RetratoImovel` ADD CONSTRAINT `RetratoImovel_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `RetratoTipoServico` ADD CONSTRAINT `RetratoTipoServico_retratoImovelId_fkey` FOREIGN KEY (`retratoImovelId`) REFERENCES `RetratoImovel`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_briefingId_fkey` FOREIGN KEY (`briefingId`) REFERENCES `Briefing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `ModeloBriefing` ADD CONSTRAINT `ModeloBriefing_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `CampoModeloBriefing` ADD CONSTRAINT `CampoModeloBriefing_modeloBriefingId_fkey` FOREIGN KEY (`modeloBriefingId`) REFERENCES `ModeloBriefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `CampoModeloBriefing` ADD CONSTRAINT `CampoModeloBriefing_paiId_fkey` FOREIGN KEY (`paiId`) REFERENCES `CampoModeloBriefing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `CampoModeloBriefing` ADD CONSTRAINT `CampoModeloBriefing_tipoCampoId_fkey` FOREIGN KEY (`tipoCampoId`) REFERENCES `TipoCampoBriefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Briefing` ADD CONSTRAINT `Briefing_modeloBriefingId_fkey` FOREIGN KEY (`modeloBriefingId`) REFERENCES `ModeloBriefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Briefing` ADD CONSTRAINT `Briefing_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Briefing` ADD CONSTRAINT `Briefing_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `Lead`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Briefing` ADD CONSTRAINT `Briefing_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `Briefing` ADD CONSTRAINT `Briefing_criadoPorId_fkey` FOREIGN KEY (`criadoPorId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `CampoBriefing` ADD CONSTRAINT `CampoBriefing_briefingId_fkey` FOREIGN KEY (`briefingId`) REFERENCES `Briefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `CampoBriefing` ADD CONSTRAINT `CampoBriefing_paiId_fkey` FOREIGN KEY (`paiId`) REFERENCES `CampoBriefing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `CampoBriefing` ADD CONSTRAINT `CampoBriefing_tipoCampoId_fkey` FOREIGN KEY (`tipoCampoId`) REFERENCES `TipoCampoBriefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `RespostaBriefing` ADD CONSTRAINT `RespostaBriefing_briefingId_fkey` FOREIGN KEY (`briefingId`) REFERENCES `Briefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `RespostaBriefing` ADD CONSTRAINT `RespostaBriefing_campoId_fkey` FOREIGN KEY (`campoId`) REFERENCES `CampoBriefing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `RespostaBriefing` ADD CONSTRAINT `RespostaBriefing_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `Imovel`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
