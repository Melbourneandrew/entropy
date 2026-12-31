CREATE TABLE `passages` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`slot` integer,
	`text` text NOT NULL,
	`author` text NOT NULL,
	`source` text NOT NULL,
	`work` text,
	`license` text,
	`changes` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `passage_slot` ON `passages` (`slot`);