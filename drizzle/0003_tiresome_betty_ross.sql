CREATE TABLE `employee_details` (
	`owner` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`job` text NOT NULL,
	`joined` text NOT NULL,
	PRIMARY KEY(`owner`, `email`)
);
--> statement-breakpoint
CREATE TABLE `removed_accounts` (
	`owner` text NOT NULL,
	`subject` text NOT NULL,
	PRIMARY KEY(`owner`, `subject`)
);
--> statement-breakpoint
ALTER TABLE `profiles` ADD `work_id` text;