export interface AppConfig {
  serverUrl: string;
  username: string;
  autojoin: string[];
  password?: string;
}

export function loadConfig(): AppConfig {
  const suffix = Math.floor(Math.random() * 9000) + 1000;
  return {
    serverUrl:
      process.env.PKS_SERVER_URL ?? 'ws://localhost:8000/showdown/websocket',
    username: process.env.PKS_USERNAME ?? `PKS${suffix}`,
    autojoin: (process.env.PKS_AUTOJOIN ?? 'lobby')
      .split(',')
      .map((room) => room.trim())
      .filter(Boolean),
    password: process.env.PKS_PASSWORD || undefined,
  };
}
