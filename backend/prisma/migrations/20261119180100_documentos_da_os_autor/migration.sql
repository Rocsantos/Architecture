-- Completa a 20261119180000_documentos_da_os (ADR 014), que saiu sem a chave estrangeira do autor do documento.

-- AddForeignKey
ALTER TABLE `DocumentoOS` ADD CONSTRAINT `DocumentoOS_enviadoPorId_fkey` FOREIGN KEY (`enviadoPorId`) REFERENCES `Usuario`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
