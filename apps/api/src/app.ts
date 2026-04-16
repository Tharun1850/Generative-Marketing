import fastify from "fastify";
import { loadEnv } from "./env";
import { registerOpenApi } from "./plugins/openapi";
import { registerRoutes } from "./routes";

export function buildApp() {
  const env = loadEnv();

  const app = fastify({
    logger: true,
    ajv: {
      customOptions: {
        removeAdditional: "all",
        coerceTypes: "array"
      }
    }
  });

  app.decorate("env", env);
  registerOpenApi(app);
  app.register(async (api) => {
    registerRoutes(api);
  }, { prefix: "/api/v1" });

  return app;
}

declare module "fastify" {
  interface FastifyInstance {
    env: ReturnType<typeof loadEnv>;
  }
}
