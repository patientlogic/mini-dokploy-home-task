import {
    sqliteTable,
    text,
    integer
  } from "drizzle-orm/sqlite-core";
  
  export const deployments = sqliteTable(
    "deployments",
    {
      id: text("id").primaryKey(),
  
      repoUrl: text("repo_url").notNull(),
  
      dockerfilePath:
        text("dockerfile_path").notNull(),
  
      exposedPort:
        integer("exposed_port").notNull(),
  
      subdomain:
        text("subdomain").notNull(),
  
      serviceName:
        text("service_name").notNull(),
  
      imageName:
        text("image_name").notNull(),
  
      status:
        text("status").notNull()
    }
  );