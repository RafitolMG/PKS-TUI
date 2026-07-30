import { render } from 'ink';
import { App } from './ui/App';
import { ShowdownConnection } from './net/connection';
import { loadConfig } from './config';

const config = loadConfig();

const connection = new ShowdownConnection({
  url: config.serverUrl,
  username: config.username,
  autojoin: config.autojoin,
  password: config.password,
});

render(<App connection={connection} />);
