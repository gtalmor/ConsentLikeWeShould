import mongoose from "mongoose";
import { env } from "./env";

export const connectToDatabase = async (): Promise<typeof mongoose> => {
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.MONGO_URI);
  return mongoose;
};
