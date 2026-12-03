import pino from 'pino';

const configLogger = () => {
  const level = (process.env.LOG_LEVEL ?? 'info') as pino.Level;
  const transport =
    process.env.LOG_FORMAT === 'pretty' && process.env.NODE_ENV !== 'production'
      ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } }
      : undefined;
  return pino({ level, transport });
};

export const logger = configLogger();

export type Logger = pino.Logger;
