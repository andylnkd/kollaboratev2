import { spawn } from "node:child_process";

// Docker Compose env_file preserves literal surrounding quotes around values in .env.
// Clean every env var once before Next.js / Clerk SDK modules load process.env.
const cleanEnv = { ...process.env };
for (const [key, value] of Object.entries(cleanEnv)) {
  if (typeof value === "string") {
    cleanEnv[key] = value.trim().replace(/^["']|["']$/g, "");
  }
}

const child = spawn(process.execPath, ["server.js"], {
  stdio: "inherit",
  env: cleanEnv,
});

for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, () => child.kill(sig));
}

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  }
  process.exit(code ?? 0);
});
