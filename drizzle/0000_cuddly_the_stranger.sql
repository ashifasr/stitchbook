CREATE TABLE `books` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`samples` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `entries` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
