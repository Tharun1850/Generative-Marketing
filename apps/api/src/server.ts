import { buildApp } from "./app";

async function main() {
  const app = buildApp();
  const { API_HOST, API_PORT } = app.env;

  try {
    await app.listen({ host: API_HOST, port: API_PORT });
  } catch (error) {
    app.log.error(error);
    process.exitCode = 1;
  }
}

void main();
