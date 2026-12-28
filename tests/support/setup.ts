import { beforeEach } from 'vitest';
import { installChromeFake } from './chrome-fake';

// Modules read `chrome` at import time, so it has to exist before any of them load.
installChromeFake();
beforeEach(() => {
  installChromeFake();
});
