CREATE TABLE `pollResponses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pollId` integer NOT NULL,
	`responseType` text NOT NULL,
	`textValue` text,
	`numberValue` real,
	`jsonValue` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`pollId`) REFERENCES `polls`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `pollResponses_pollId_idx` ON `pollResponses` (`pollId`);--> statement-breakpoint
ALTER TABLE `polls` ADD `question_type` text DEFAULT 'choice' NOT NULL;--> statement-breakpoint
ALTER TABLE `polls` ADD `settings_json` text;--> statement-breakpoint
ALTER TABLE `polls` ADD `theme` text DEFAULT 'default' NOT NULL;