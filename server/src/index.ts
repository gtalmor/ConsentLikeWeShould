import app from "./app";
import { connectToDatabase } from "./config/db";
import { env } from "./config/env";

const bootstrap = async () => {
  await connectToDatabase();
  app.listen(env.PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Server running on port ${env.PORT}`);
  });
};

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Failed to start server", error);
  process.exit(1);
});
