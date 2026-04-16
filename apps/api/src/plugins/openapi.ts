import type { FastifyInstance } from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";

export function registerOpenApi(app: FastifyInstance) {
  app.register(swagger, {
    openapi: {
      info: {
        title: "GenMarketing OSS API",
        description: "OpenAPI-ready scaffold for the clean-room generative marketing backend.",
        version: "0.1.0"
      },
      servers: [{ url: "http://localhost:3000" }]
    }
  });

  app.register(swaggerUi, {
    routePrefix: "/docs"
  });
}
