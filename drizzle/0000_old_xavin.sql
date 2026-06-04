CREATE TABLE `deployments` (
	`id` text PRIMARY KEY NOT NULL,
	`repo_url` text NOT NULL,
	`dockerfile_path` text NOT NULL,
	`exposed_port` integer NOT NULL,
	`subdomain` text NOT NULL,
	`service_name` text NOT NULL,
	`image_name` text NOT NULL,
	`status` text NOT NULL
);
