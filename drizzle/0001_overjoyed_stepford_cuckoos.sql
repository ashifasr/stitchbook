CREATE TABLE `activity` (
	`owner` text NOT NULL,
	`revision` integer NOT NULL,
	`area` text NOT NULL,
	`actor` text NOT NULL,
	`description` text NOT NULL,
	`at` text NOT NULL,
	PRIMARY KEY(`owner`, `revision`)
);
--> statement-breakpoint
CREATE TABLE `staff` (
	`owner` text NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`area` text NOT NULL,
	PRIMARY KEY(`owner`, `email`)
);
