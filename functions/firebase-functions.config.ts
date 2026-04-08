import { defineConfig } from "firebase-functions/params";

export default defineConfig({
  runtimeOptions: {
    memory: "512MiB",
    timeoutSeconds: 60,
  },
});
