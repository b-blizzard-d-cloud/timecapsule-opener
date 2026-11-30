// timecapsule-dev-opener: opens the capsules whose time has come. Trigger: EventBridge Scheduler,
// once a minute, asynchronous invocation. Lambda sends the return value to the topic timecapsule-dev-events
// as an invocation record (destination OnSuccess); the mailer function writes the notifications.
// The web server no longer opens capsules: this function is the only place where opened_at is set.
import pg from "pg";

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // RDS accepts only encrypted connections. "no-verify" keeps TLS but skips the CA check.
  ssl: process.env.PGSSLMODE === "no-verify" ? { rejectUnauthorized: false } : undefined,
  max: 1,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 2000,
});

// One UPDATE both opens the capsules and returns them. Only rows with opened_at IS NULL are changed,
// so two runs at the same time never open the same capsule twice.
const OPEN_DUE = `
  UPDATE capsules c
     SET opened_at = (now() AT TIME ZONE 'UTC')
    FROM users u
   WHERE u.id = c.user_id
     AND c.opened_at IS NULL
     AND c.open_at <= (now() AT TIME ZONE 'UTC')
  RETURNING c.id, c.user_id AS "userId", c.title,
            COALESCE(c.recipient_email, u.email) AS recipient, c.open_at AS "openAt"`;

export const handler = async () => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(OPEN_DUE);
    console.log(JSON.stringify({ opened: rows.length }));
    return { type: "capsules.opened", count: rows.length, opened: rows };
  } finally {
    client.release();
  }
};
