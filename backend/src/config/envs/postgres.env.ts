import { registerAs } from "@nestjs/config";

export default registerAs("postgres", () => ({
  host: process.env.PG_HOST ?? "localhost",
  port: parseInt(process.env.PG_PORT ?? "5432", 10),
  username: process.env.PG_USER ?? "postgres",
  password: process.env.PG_PASS ?? "",
  database: process.env.PG_DB ?? "myapp",
  synchronize: process.env.NODE_ENV !== "production",
}));
