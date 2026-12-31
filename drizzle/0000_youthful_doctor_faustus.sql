CREATE TABLE `readings` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`topic` text NOT NULL,
	`slot` integer NOT NULL,
	`text` text NOT NULL,
	`author` text NOT NULL,
	`source` text NOT NULL,
	`work` text,
	`license` text,
	`changes` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `topic_slot` ON `readings` (`topic`,`slot`);