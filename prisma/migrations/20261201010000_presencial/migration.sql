-- Padroniza a categoria e as observações sem alterar IDs, contagens ou datas das turmas.
ALTER TABLE `BoardVersion` ALTER COLUMN `schemaVersion` SET DEFAULT 3;

START TRANSACTION;
SELECT `id` FROM `BoardVersion` WHERE `id` = 1 FOR UPDATE;

UPDATE `Schedule`
SET `track` = 'presencial',
    `identityKey` = CONCAT('presencial:', UPPER(`code`))
WHERE `track` IN ('tecnico', 'presencial');

-- Se as duas chaves já existirem com conteúdo idêntico, mantém uma única cópia.
-- Conteúdos diferentes causam conflito de chave e rollback, sem descartar avisos.
DELETE previous FROM `BoardNotes` AS previous
INNER JOIN `BoardNotes` AS current ON current.`track` = 'presencial'
WHERE previous.`track` = 'tecnico' AND BINARY previous.`content` = BINARY current.`content`;
UPDATE `BoardNotes` SET `track` = 'presencial' WHERE `track` = 'tecnico';

UPDATE `BoardVersion`
SET `schemaVersion` = 3, `revision` = `revision` + 1, `updatedAt` = CURRENT_TIMESTAMP(3)
WHERE `id` = 1;
COMMIT;
