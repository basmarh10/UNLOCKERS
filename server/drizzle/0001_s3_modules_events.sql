CREATE TABLE `game_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`game_id` text NOT NULL,
	`at` integer NOT NULL,
	`type` text NOT NULL,
	`payload` text,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `game_events_game_idx` ON `game_events` (`game_id`);--> statement-breakpoint
CREATE TABLE `module_states` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`module_id` text NOT NULL,
	`status` text NOT NULL,
	`state` text NOT NULL,
	`solved_at` integer,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `module_states_game_idx` ON `module_states` (`game_id`);