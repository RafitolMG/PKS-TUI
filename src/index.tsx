import { render } from 'ink';
import { App } from './ui/App';
import { ShowdownConnection } from './net/connection';
import { loadConfig } from './config';
import { loadSession } from './net/session';

const config = loadConfig();
const session = loadSession();

const connection = new ShowdownConnection({
  url: config.serverUrl,
  username: session?.username ?? config.username,
  autojoin: config.autojoin,
  password: config.password,
  session,
});

render(<App connection={connection} />);
