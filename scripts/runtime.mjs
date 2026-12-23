import { parseArgs } from "node:util";

function validUrl(input, label) {
  try {
    return new URL(input);
  } catch {
    throw Error("Check " + label + " in your server environment.");
  }
}

export function runtime(env, args = []) {
  const db = validUrl(env.DATABASE_URL, "DATABASE_URL");
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    !db.hostname ||
    db.pathname.length < 2
  )
    throw Error("DATABASE_URL must identify a PostgreSQL host and database.");

  const { values } = parseArgs({
    args,
    options: {
      hostname: { type: "string", short: "H" },
      port: { type: "string", short: "p" },
      keepAliveTimeout: { type: "string" },
    },
  });
  const port = Number(values.port ?? env.PORT ?? "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Use a port between 1 and 65535.");
  const host = values.hostname ?? "127.0.0.1";
  const loopback = ["127.0.0.1", "localhost", "::1"];
  const origin = env.APP_ORIGIN && validUrl(env.APP_ORIGIN, "APP_ORIGIN");
  if (
    origin &&
    (origin.origin !== env.APP_ORIGIN ||
      !(
        origin.protocol === "https:" ||
        (origin.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
      ))
  ) {
    throw Error(
      "APP_ORIGIN must be an exact HTTPS origin, or HTTP on loopback, without a trailing slash.",
    );
  }
  if (!loopback.includes(host) && origin?.protocol !== "https:")
    throw Error(
      "Set APP_ORIGIN to the public HTTPS origin before binding outside loopback.",
    );

  for (const name of [
    "RUN_BACKGROUND_JOBS",
    "AUTOMATION_SEND",
    "DISABLE_WEB_PUSH",
  ]) {
    if (env[name] && !["0", "1"].includes(env[name]))
      throw Error(name + " must be 0 or 1.");
  }
  if (
    (env.VAPID_PUBLIC_KEY || env.VAPID_PRIVATE_KEY) &&
    !(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT)
  )
    throw Error("Complete the VAPID configuration or unset both keys.");
  const probeHost =
    host === "0.0.0.0" ? "127.0.0.1" : host === "::" ? "::1" : host;
  const address = probeHost.includes(":") ? "[" + probeHost + "]" : probeHost;
  const serverArgs = ["--hostname", host, "--port", String(port)];
  if (values.keepAliveTimeout)
    serverArgs.push("--keepAliveTimeout", values.keepAliveTimeout);
  return {
    serverArgs,
    url: "http://" + address + ":" + port + "/api/health",
    jobs: env.RUN_BACKGROUND_JOBS !== "0",
  };
}
