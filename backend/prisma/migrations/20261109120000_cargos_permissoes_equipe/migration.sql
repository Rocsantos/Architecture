-- Papéis viram cargos com checklist de permissões, e o usuário ganha soft delete (ADRs 004 e 005).
-- Escrita à mão: o diff gerado pelo Prisma removia Usuario.permissaoId antes de copiar o papel de cada usuário.
-- No MySQL, DDL não roda em transação. Se um passo falhar, corrija o banco antes de rodar de novo.

-- 1. Cargo
CREATE TABLE `Cargo` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nome` VARCHAR(63) NOT NULL,
    `descricao` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `Cargo_nome_key`(`nome`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Novas colunas do usuário. permissaoId continua até o passo 4
ALTER TABLE `Usuario` ADD COLUMN `ativo` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `cargoId` INTEGER NULL;

-- 3. Dados: cada papel vira um cargo de mesmo nome, e cada usuário recebe o cargo do seu papel.
--    O seed completa o checklist dos cargos padrão (SOCIO, ARQUITETO, ADMINISTRATIVO, ESTAGIARIO).
INSERT INTO `Cargo` (`nome`, `descricao`)
SELECT `name`, `desc` FROM `Permissao`;

UPDATE `Usuario` u
    INNER JOIN `Permissao` p ON p.`id` = u.`permissaoId`
    INNER JOIN `Cargo` c ON c.`nome` = p.`name`
SET u.`cargoId` = c.`id`;

-- 4. Remove o vínculo antigo
ALTER TABLE `Usuario` DROP FOREIGN KEY `Usuario_permissaoId_fkey`;

ALTER TABLE `Usuario` DROP COLUMN `permissaoId`;

-- 5. Permissao vira o catálogo do checklist. As linhas antigas já estão em Cargo, e o seed popula o catálogo
DELETE FROM `Permissao`;

DROP INDEX `Permissao_name_key` ON `Permissao`;

ALTER TABLE `Permissao` DROP PRIMARY KEY,
    DROP COLUMN `desc`,
    DROP COLUMN `name`,
    ADD COLUMN `atualizadoEm` DATETIME(3) NULL,
    ADD COLUMN `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `descricao` VARCHAR(255) NULL,
    ADD COLUMN `entidade` VARCHAR(31) NOT NULL,
    ADD COLUMN `nome` VARCHAR(63) NOT NULL,
    MODIFY `id` INTEGER NOT NULL AUTO_INCREMENT,
    ADD PRIMARY KEY (`id`);

CREATE UNIQUE INDEX `Permissao_entidade_key` ON `Permissao`(`entidade`);

-- 6. Booleanos do checklist por cargo
CREATE TABLE `CargoPermissao` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cargoId` INTEGER NOT NULL,
    `permissaoId` INTEGER NOT NULL,
    `ver` BOOLEAN NOT NULL DEFAULT false,
    `criar` BOOLEAN NOT NULL DEFAULT false,
    `editar` BOOLEAN NOT NULL DEFAULT false,
    `excluir` BOOLEAN NOT NULL DEFAULT false,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `CargoPermissao_cargoId_permissaoId_key`(`cargoId`, `permissaoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 7. Chaves estrangeiras
ALTER TABLE `CargoPermissao` ADD CONSTRAINT `CargoPermissao_cargoId_fkey` FOREIGN KEY (`cargoId`) REFERENCES `Cargo`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `CargoPermissao` ADD CONSTRAINT `CargoPermissao_permissaoId_fkey` FOREIGN KEY (`permissaoId`) REFERENCES `Permissao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Usuario` ADD CONSTRAINT `Usuario_cargoId_fkey` FOREIGN KEY (`cargoId`) REFERENCES `Cargo`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
