/**
 * Logger — All output goes to stderr so JSON on stdout stays clean
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

let currentLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}

export function getLogLevel(): LogLevel {
  return currentLevel;
}

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[currentLevel];
}

export const logger = {
  debug(message: string, ...args: unknown[]): void {
    if (shouldLog('debug')) {
      process.stderr.write(`[DEBUG] ${message}${args.length ? ' ' + args.join(' ') : ''}\n`);
    }
  },

  info(message: string, ...args: unknown[]): void {
    if (shouldLog('info')) {
      process.stderr.write(`[Orchestrator] ${message}${args.length ? ' ' + args.join(' ') : ''}\n`);
    }
  },

  warn(message: string, ...args: unknown[]): void {
    if (shouldLog('warn')) {
      process.stderr.write(`[WARN] ${message}${args.length ? ' ' + args.join(' ') : ''}\n`);
    }
  },

  error(message: string, ...args: unknown[]): void {
    if (shouldLog('error')) {
      process.stderr.write(`[ERROR] ${message}${args.length ? ' ' + args.join(' ') : ''}\n`);
    }
  },
};
