// Environment loader — imported FIRST in server/index.js.
// ES module imports are hoisted, so any env-reading code in modules imported
// below this one would otherwise execute before dotenv.config() runs.
// Keeping the loader in its own module ensures it evaluates first.
// dotenv is CommonJS; Node 14.5.0's ESM loader can't detect its named
// exports, so import the default and destructure (works on all Node versions).
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { config } = dotenv;

const here = dirname(fileURLToPath(import.meta.url));

// Precedence (highest wins): shell env > server/.env > project-root .env.
// dotenv.config() never overrides values already present in process.env,
// which gives us this ordering naturally — just load the most-specific file first.
config({ path: join(here, '.env') });
config({ path: join(here, '..', '.env') });
