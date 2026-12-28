CREATE TABLE `profiles` (
	`owner` text NOT NULL,
	`subject` text NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`phone_check` text NOT NULL,
	`remembered` integer NOT NULL,
	PRIMARY KEY(`owner`, `subject`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profile_address` ON `profiles` (`owner`,`email`);