-- Base: schema do commit e3376c7, o último antes dos cargos (ADR 006).
-- Bancos criados antes desta pasta existir são marcados como já tendo esta migração:
--   npx prisma migrate resolve --applied 0_init

-- CreateTable
CREATE TABLE `Configuracao` (
    `chave` VARCHAR(63) NOT NULL,
    `valor` VARCHAR(1024) NOT NULL,
    `atualizadoEm` DATETIME(3) NOT NULL,
    `atualizadoPor` CHAR(36) NULL,

    PRIMARY KEY (`chave`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Cliente` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pfId` INTEGER NOT NULL,
    `pjId` INTEGER NULL,
    `email` VARCHAR(191) NOT NULL,
    `celular` CHAR(16) NULL,
    `telefone` CHAR(16) NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Cliente_pfId_key`(`pfId`),
    UNIQUE INDEX `Cliente_pjId_key`(`pjId`),
    UNIQUE INDEX `Cliente_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PessoaFisica` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cpf` CHAR(14) NOT NULL,
    `copiaCpf` BOOLEAN NOT NULL DEFAULT false,
    `estadoCivilId` INTEGER NULL,
    `nome` VARCHAR(255) NOT NULL,
    `dataNascimento` DATE NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `PessoaFisica_cpf_key`(`cpf`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RG` (
    `pfId` INTEGER NOT NULL,
    `rg` CHAR(20) NOT NULL,
    `copiaRg` BOOLEAN NOT NULL DEFAULT false,
    `uf` CHAR(2) NOT NULL,
    `orgao` CHAR(10) NOT NULL,
    `dataEmissao` DATE NOT NULL,

    UNIQUE INDEX `RG_rg_key`(`rg`),
    PRIMARY KEY (`pfId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EstadoCivil` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `desc` VARCHAR(20) NOT NULL,

    UNIQUE INDEX `EstadoCivil_desc_key`(`desc`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PessoaJuridica` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `representanteId` INTEGER NOT NULL,
    `cnpj` CHAR(14) NOT NULL,
    `copiaCnpj` BOOLEAN NOT NULL DEFAULT false,
    `inscricaoMunicipal` VARCHAR(15) NULL,
    `copiaInscricao` BOOLEAN NOT NULL DEFAULT false,
    `razaoSocial` VARCHAR(255) NOT NULL,
    `nomeFantasia` VARCHAR(255) NULL,
    `ramoAtividade` VARCHAR(100) NULL,
    `representanteCargo` VARCHAR(100) NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `PessoaJuridica_representanteId_key`(`representanteId`),
    UNIQUE INDEX `PessoaJuridica_cnpj_key`(`cnpj`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Usuario` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `username` VARCHAR(63) NOT NULL,
    `permissaoId` TINYINT NULL,
    `equipeId` TINYINT NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,
    `password` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `Usuario_email_key`(`email`),
    UNIQUE INDEX `Usuario_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Permissao` (
    `id` TINYINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(63) NOT NULL,
    `desc` VARCHAR(255) NULL,

    UNIQUE INDEX `Permissao_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Equipe` (
    `id` TINYINT NOT NULL AUTO_INCREMENT,
    `adminId` CHAR(36) NOT NULL,
    `name` VARCHAR(63) NOT NULL,
    `desc` VARCHAR(255) NULL,

    UNIQUE INDEX `Equipe_adminId_key`(`adminId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Documento` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `descricao` VARCHAR(255) NOT NULL,
    `dataCriacao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dataAtualizado` DATETIME(3) NOT NULL,
    `localizado` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentoCliente` (
    `clienteId` INTEGER NOT NULL,
    `documentoId` INTEGER NOT NULL,

    PRIMARY KEY (`clienteId`, `documentoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentoImovel` (
    `imovelId` INTEGER NOT NULL,
    `documentoId` INTEGER NOT NULL,

    PRIMARY KEY (`imovelId`, `documentoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentoOS` (
    `ordemDeServicoId` INTEGER NOT NULL,
    `documentoId` INTEGER NOT NULL,

    PRIMARY KEY (`ordemDeServicoId`, `documentoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentoPF` (
    `pfId` INTEGER NOT NULL,
    `documentoId` INTEGER NOT NULL,

    PRIMARY KEY (`pfId`, `documentoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentoPJ` (
    `pjId` INTEGER NOT NULL,
    `documentoId` INTEGER NOT NULL,

    PRIMARY KEY (`pjId`, `documentoId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Endereco` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cep` CHAR(8) NOT NULL,
    `estado` CHAR(2) NOT NULL,
    `cidade` VARCHAR(255) NOT NULL,
    `bairro` VARCHAR(255) NOT NULL,
    `logradouro` VARCHAR(255) NOT NULL,
    `numero` VARCHAR(10) NOT NULL,
    `complemento` VARCHAR(255) NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ImovelCliente` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `clienteId` INTEGER NOT NULL,
    `enderecoId` INTEGER NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Etapa` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tipoServicoId` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LinhaDoTempo` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ordemDeServicoId` INTEGER NOT NULL,
    `etapaId` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(255) NULL,
    `dataCriacao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dataConclusao` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrdemDeServico` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `clienteId` INTEGER NOT NULL,
    `imovelId` INTEGER NULL,
    `responsavelId` VARCHAR(36) NOT NULL,
    `revisorId` VARCHAR(36) NOT NULL,
    `situacaoId` INTEGER NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `dataCriacao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dataRecebido` DATETIME(3) NULL,
    `dataFinalizacao` DATETIME(3) NULL,
    `dataPrazo` DATE NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Servico` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ordemDeServicoId` INTEGER NOT NULL,
    `tipoServicoId` INTEGER NOT NULL,
    `observacao` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Situacao` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(100) NOT NULL,
    `cor` VARCHAR(7) NOT NULL DEFAULT '#000000',
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Situacao_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Tag` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(100) NOT NULL,
    `cor` VARCHAR(7) NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OSTag` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tagId` INTEGER NOT NULL,
    `osId` INTEGER NOT NULL,

    UNIQUE INDEX `OSTag_tagId_osId_key`(`tagId`, `osId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TipoServico` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `titulo` VARCHAR(100) NOT NULL,
    `descricao` VARCHAR(255) NOT NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `TipoServico_titulo_key`(`titulo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TipoServicoAssociado` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `servicoPaiId` INTEGER NOT NULL,
    `servicoFilhoId` INTEGER NOT NULL,

    UNIQUE INDEX `TipoServicoAssociado_servicoPaiId_servicoFilhoId_key`(`servicoPaiId`, `servicoFilhoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Cliente` ADD CONSTRAINT `Cliente_pfId_fkey` FOREIGN KEY (`pfId`) REFERENCES `PessoaFisica`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Cliente` ADD CONSTRAINT `Cliente_pjId_fkey` FOREIGN KEY (`pjId`) REFERENCES `PessoaJuridica`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PessoaFisica` ADD CONSTRAINT `PessoaFisica_estadoCivilId_fkey` FOREIGN KEY (`estadoCivilId`) REFERENCES `EstadoCivil`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RG` ADD CONSTRAINT `RG_pfId_fkey` FOREIGN KEY (`pfId`) REFERENCES `PessoaFisica`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PessoaJuridica` ADD CONSTRAINT `PessoaJuridica_representanteId_fkey` FOREIGN KEY (`representanteId`) REFERENCES `PessoaFisica`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Usuario` ADD CONSTRAINT `Usuario_equipeId_fkey` FOREIGN KEY (`equipeId`) REFERENCES `Equipe`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Usuario` ADD CONSTRAINT `Usuario_permissaoId_fkey` FOREIGN KEY (`permissaoId`) REFERENCES `Permissao`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Equipe` ADD CONSTRAINT `Equipe_adminId_fkey` FOREIGN KEY (`adminId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoCliente` ADD CONSTRAINT `DocumentoCliente_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoCliente` ADD CONSTRAINT `DocumentoCliente_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoImovel` ADD CONSTRAINT `DocumentoImovel_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `ImovelCliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoImovel` ADD CONSTRAINT `DocumentoImovel_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoOS` ADD CONSTRAINT `DocumentoOS_ordemDeServicoId_fkey` FOREIGN KEY (`ordemDeServicoId`) REFERENCES `OrdemDeServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoOS` ADD CONSTRAINT `DocumentoOS_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoPF` ADD CONSTRAINT `DocumentoPF_pfId_fkey` FOREIGN KEY (`pfId`) REFERENCES `PessoaFisica`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoPF` ADD CONSTRAINT `DocumentoPF_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoPJ` ADD CONSTRAINT `DocumentoPJ_pjId_fkey` FOREIGN KEY (`pjId`) REFERENCES `PessoaJuridica`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentoPJ` ADD CONSTRAINT `DocumentoPJ_documentoId_fkey` FOREIGN KEY (`documentoId`) REFERENCES `Documento`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ImovelCliente` ADD CONSTRAINT `ImovelCliente_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ImovelCliente` ADD CONSTRAINT `ImovelCliente_enderecoId_fkey` FOREIGN KEY (`enderecoId`) REFERENCES `Endereco`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Etapa` ADD CONSTRAINT `Etapa_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_ordemDeServicoId_fkey` FOREIGN KEY (`ordemDeServicoId`) REFERENCES `OrdemDeServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LinhaDoTempo` ADD CONSTRAINT `LinhaDoTempo_etapaId_fkey` FOREIGN KEY (`etapaId`) REFERENCES `Etapa`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_clienteId_fkey` FOREIGN KEY (`clienteId`) REFERENCES `Cliente`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_imovelId_fkey` FOREIGN KEY (`imovelId`) REFERENCES `ImovelCliente`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_responsavelId_fkey` FOREIGN KEY (`responsavelId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_revisorId_fkey` FOREIGN KEY (`revisorId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_situacaoId_fkey` FOREIGN KEY (`situacaoId`) REFERENCES `Situacao`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Servico` ADD CONSTRAINT `Servico_ordemDeServicoId_fkey` FOREIGN KEY (`ordemDeServicoId`) REFERENCES `OrdemDeServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Servico` ADD CONSTRAINT `Servico_tipoServicoId_fkey` FOREIGN KEY (`tipoServicoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OSTag` ADD CONSTRAINT `OSTag_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `Tag`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OSTag` ADD CONSTRAINT `OSTag_osId_fkey` FOREIGN KEY (`osId`) REFERENCES `OrdemDeServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TipoServicoAssociado` ADD CONSTRAINT `TipoServicoAssociado_servicoPaiId_fkey` FOREIGN KEY (`servicoPaiId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TipoServicoAssociado` ADD CONSTRAINT `TipoServicoAssociado_servicoFilhoId_fkey` FOREIGN KEY (`servicoFilhoId`) REFERENCES `TipoServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

