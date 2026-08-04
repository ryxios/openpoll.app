ALTER TABLE `pollResponses` ADD `participantId` text;--> statement-breakpoint
ALTER TABLE `pollResponses` ADD `normalizedValue` text;--> statement-breakpoint
CREATE INDEX `pollResponses_pollParticipant_idx` ON `pollResponses` (`pollId`,`participantId`);