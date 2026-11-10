-- CreateTable
CREATE TABLE `Contrato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `clienteId` INTEGER NOT NULL,
    `imovelId` INTEGER NOT NULL,
    `modeloContratoId` INTEGER NOT NULL,
    `situacaoContratoId` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `observacao` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ContratoTipoServico` (
    `contratoId` INTEGER NOT NULL,
    `tipoServicoId` INTEGER NOT NULL,

    PRIMARY KEY (`contratoId`, `tipoServicoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SituacaoContrato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `codigo` VARCHAR(31) NOT NULL,
    `nome` VARCHAR(63) NOT NULL,

    UNIQUE INDEX `SituacaoContrato_codigo_key`(`codigo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VersaoContrato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contratoId` INTEGER NOT NULL,
    `numero` INTEGER NOT NULL,
    `texto` MEDIUMTEXT NOT NULL,
    `hash` CHAR(64) NOT NULL,
    `criadoPorId` VARCHAR(36) NOT NULL,
    `documentoId` INTEGER NULL,
    `documentoAssinadoId` INTEGER NULL,
    `assinadaEm` DATE NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `VersaoContrato_documentoId_key`(`documentoId`),
    UNIQUE INDEX `VersaoContrato_documentoAssinadoId_key`(`documentoAssinadoId`),
    UNIQUE INDEX `VersaoContrato_contratoId_numero_key`(`contratoId`, `numero`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AditivoContrato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contratoId` INTEGER NOT NULL,
    `numero` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `texto` MEDIUMTEXT NOT NULL,
    `hash` CHAR(64) NOT NULL,
    `criadoPorId` VARCHAR(36) NOT NULL,
    `documentoId` INTEGER NULL,
    `documentoAssinadoId` INTEGER NULL,
    `assinadoEm` DATE NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `AditivoContrato_documentoId_key`(`documentoId`),
    UNIQUE INDEX `AditivoContrato_documentoAssinadoId_key`(`documentoAssinadoId`),
    UNIQUE INDEX `AditivoContrato_contratoId_numero_key`(`contratoId`, `numero`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ModeloContrato` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tipoServicoId` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `texto` MEDIUMTEXT NOT NULL,
    `padrao` BOOLEAN NOT NULL DEFAULT false,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `ImovelCliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_modeloContratoId_fkey` FOREIGN KEY (`modeloContratoId`) REFERENCES `ModeloContrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Contrato` ADD CONSTRAINT `Contrato_situacaoContratoId_fkey` FOREIGN KEY (`situacaoContratoId`) REFERENCES `SituacaoContrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ContratoTipoServico` ADD CONSTRAINT `ContratoTipoServico_contratoId_fkey` FOREIGN KEY (`contratoId`) REFERENCES `Contrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ContratoTipoServico` ADD CONSTRAINT `ContratoTipoServico_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VersaoContrato` ADD CONSTRAINT `VersaoContrato_contratoId_fkey` FOREIGN KEY (`contratoId`) REFERENCES `Contrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VersaoContrato` ADD CONSTRAINT `VersaoContrato_criadoPorId_fkey` FOREIGN KEY (`criadoPorId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VersaoContrato` ADD CONSTRAINT `VersaoContrato_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VersaoContrato` ADD CONSTRAINT `VersaoContrato_documentoAssinadoId_fkey` FOREIGN KEY (`documentoAssinadoId`) REFERENCES `Documento`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AditivoContrato` ADD CONSTRAINT `AditivoContrato_contratoId_fkey` FOREIGN KEY (`contratoId`) REFERENCES `Contrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AditivoContrato` ADD CONSTRAINT `AditivoContrato_criadoPorId_fkey` FOREIGN KEY (`criadoPorId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AditivoContrato` ADD CONSTRAINT `AditivoContrato_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AditivoContrato` ADD CONSTRAINT `AditivoContrato_documentoAssinadoId_fkey` FOREIGN KEY (`documentoAssinadoId`) REFERENCES `Documento`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ModeloContrato` ADD CONSTRAINT `ModeloContrato_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
