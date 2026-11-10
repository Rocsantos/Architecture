-- Fase 4 (ADR 008): projeto, categoria da situação, histórico de situação da OS, data de início e checklist.
-- Escrita à mão a partir do `prisma migrate diff`: Situacao.categoriaId é obrigatório e precisa ser
-- preenchido nas situações existentes antes de virar NOT NULL.

-- 1. Categorias fixas da situação (o seed mantém os nomes)
CREATE TABLE `CategoriaSituacao` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `codigo` VARCHAR(31) NOT NULL,
    `nome` VARCHAR(63) NOT NULL,

    UNIQUE INDEX `CategoriaSituacao_codigo_key`(`codigo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `CategoriaSituacao` (`codigo`, `nome`) VALUES
    ('A_FAZER', 'A fazer'),
    ('EM_ANDAMENTO', 'Em andamento'),
    ('EM_REVISAO', 'Em revisão'),
    ('CONCLUIDA', 'Concluída'),
    ('ATRASADA', 'Atrasada');

-- 2. Situação ganha a categoria. As situações do seed são classificadas pelo nome;
--    qualquer outra criada pelo escritório começa como "A fazer" e pode ser reclassificada.
ALTER TABLE `Situacao` ADD COLUMN `categoriaId` INTEGER NULL;

UPDATE `Situacao` s JOIN `CategoriaSituacao` c ON c.`codigo` = 'A_FAZER'
    SET s.`categoriaId` = c.`id` WHERE s.`nome` IN ('EM NEGOCIAÇÃO', 'INICIADO');
UPDATE `Situacao` s JOIN `CategoriaSituacao` c ON c.`codigo` = 'EM_ANDAMENTO'
    SET s.`categoriaId` = c.`id` WHERE s.`nome` = 'EM ANDAMENTO';
UPDATE `Situacao` s JOIN `CategoriaSituacao` c ON c.`codigo` = 'EM_REVISAO'
    SET s.`categoriaId` = c.`id` WHERE s.`nome` = 'EM REVISÃO';
UPDATE `Situacao` s JOIN `CategoriaSituacao` c ON c.`codigo` = 'CONCLUIDA'
    SET s.`categoriaId` = c.`id` WHERE s.`nome` IN ('FINALIZADO', 'ENTREGUE');
UPDATE `Situacao` s JOIN `CategoriaSituacao` c ON c.`codigo` = 'A_FAZER'
    SET s.`categoriaId` = c.`id` WHERE s.`categoriaId` IS NULL;

ALTER TABLE `Situacao` MODIFY `categoriaId` INTEGER NOT NULL;

ALTER TABLE `Situacao` ADD CONSTRAINT `Situacao_categoriaId_fkey` FOREIGN KEY (`categoriaId`) REFERENCES `CategoriaSituacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. Etapa ganha a ordem do checklist. As existentes ficam na ordem em que foram criadas.
ALTER TABLE `Etapa` ADD COLUMN `ordem` INTEGER NOT NULL DEFAULT 0;
UPDATE `Etapa` SET `ordem` = `id`;

-- 4. Projeto (1:1 com o contrato)
CREATE TABLE `Projeto` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contratoId` INTEGER NOT NULL,
    `titulo` VARCHAR(100) NOT NULL,
    `observacao` VARCHAR(255) NULL,
    `ativo` BOOLEAN NOT NULL DEFAULT true,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `atualizadoEm` DATETIME(3) NULL,

    UNIQUE INDEX `Projeto_contratoId_key`(`contratoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Projeto` ADD CONSTRAINT `Projeto_contratoId_fkey` FOREIGN KEY (`contratoId`) REFERENCES `Contrato`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. OS: projeto e data de início. OS antigas ficam sem projeto.
ALTER TABLE `OrdemDeServico` ADD COLUMN `dataInicio` DATE NULL,
    ADD COLUMN `projetoId` INTEGER NULL;

ALTER TABLE `OrdemDeServico` ADD CONSTRAINT `OrdemDeServico_projetoId_fkey` FOREIGN KEY (`projetoId`) REFERENCES `Projeto`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Histórico de situação da OS, com a ressalva da devolução
CREATE TABLE `HistoricoSituacaoOS` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ordemDeServicoId` INTEGER NOT NULL,
    `situacaoAnteriorId` INTEGER NULL,
    `situacaoNovaId` INTEGER NOT NULL,
    `usuarioId` VARCHAR(36) NOT NULL,
    `ressalva` VARCHAR(500) NULL,
    `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `HistoricoSituacaoOS` ADD CONSTRAINT `HistoricoSituacaoOS_ordemDeServicoId_fkey` FOREIGN KEY (`ordemDeServicoId`) REFERENCES `OrdemDeServico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `HistoricoSituacaoOS` ADD CONSTRAINT `HistoricoSituacaoOS_situacaoAnteriorId_fkey` FOREIGN KEY (`situacaoAnteriorId`) REFERENCES `Situacao`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `HistoricoSituacaoOS` ADD CONSTRAINT `HistoricoSituacaoOS_situacaoNovaId_fkey` FOREIGN KEY (`situacaoNovaId`) REFERENCES `Situacao`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `HistoricoSituacaoOS` ADD CONSTRAINT `HistoricoSituacaoOS_usuarioId_fkey` FOREIGN KEY (`usuarioId`) REFERENCES `Usuario`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- 7. Checklist: um item por etapa em cada OS. Falha se um banco antigo tiver itens repetidos;
--    nesse caso, apague as repetições de LinhaDoTempo antes de aplicar.
CREATE UNIQUE INDEX `LinhaDoTempo_ordemDeServicoId_etapaId_key` ON `LinhaDoTempo`(`ordemDeServicoId`, `etapaId`);
