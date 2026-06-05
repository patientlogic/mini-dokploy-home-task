ALTER TABLE `deployments` ADD COLUMN `created_at` integer NOT NULL DEFAULT (cast(unixepoch('subsec') * 1000 as integer));
