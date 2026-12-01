-- CreateTable
CREATE TABLE `Schedule` (
    `id` VARCHAR(100) NOT NULL,
    `track` VARCHAR(20) NOT NULL DEFAULT 'interativo',
    `identityKey` VARCHAR(191) NOT NULL,
    `code` VARCHAR(30) NULL,
    `shift` VARCHAR(20) NULL,
    `inauguralDate` VARCHAR(10) NULL,
    `openingDate` VARCHAR(10) NULL,
    `day` INTEGER NOT NULL,
    `start` VARCHAR(5) NOT NULL,
    `end` VARCHAR(5) NOT NULL,
    `capacity` INTEGER NOT NULL,
    `available` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Schedule_identityKey_key`(`identityKey`),
    INDEX `Schedule_track_day_start_idx`(`track`, `day`, `start`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;

-- CreateTable
CREATE TABLE `BoardNotes` (
    `track` VARCHAR(20) NOT NULL,
    `content` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`track`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;

-- CreateTable
CREATE TABLE `BoardVersion` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `schemaVersion` INTEGER NOT NULL DEFAULT 2,
    `revision` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;
