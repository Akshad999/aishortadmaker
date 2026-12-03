import { spawn } from 'node:child_process';
import net from 'node:net';
import dotenv from 'dotenv';

dotenv.config({ path: '.env', quiet: true });
dotenv.config({ path: '.env.local', override: true, quiet: true });

const port = Number(process.env.PORT || 43175);

function isPortListening(targetPort) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port: targetPort });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

async function main() {
  const children = [];
  const serverRunning = await isPortListening(port);

  if (serverRunning) {
    console.log(`[dev] API server already running on port ${port}; reusing it.`);
    try {
      const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`, {
        signal: AbortSignal.timeout(2000),
      });
      const health = await healthRes.json().catch(() => null);
      if (!health?.duplicateEmailCheck || !health?.mongo) {
        console.warn(`[dev] WARNING: Existing server on port ${port} is running old code. Stop it and re-run "npm run dev" to apply server.js changes.`);
      }
    } catch {
      // Ignore health probe errors.
    }
  } else {
    const api = spawn(process.execPath, ['server.js'], { stdio: 'inherit' });
    children.push(api);
    api.on('exit', (code) => {
      if (code && code !== 0) {
        console.error(`[dev] API server exited with code ${code}`);
      }
    });
  }

  const vite = spawn(
    process.platform === 'win32' ? 'cmd.exe' : 'npx',
    process.platform === 'win32' ? ['/d', '/s', '/c', 'npx vite'] : ['vite'],
    { stdio: 'inherit' }
  );
  children.push(vite);

  const shutdown = () => {
    for (const child of children) {
      if (!child.killed) {
        child.kill();
      }
    }
  };

  process.on('SIGINT', () => {
    shutdown();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    shutdown();
    process.exit(0);
  });

  vite.on('exit', (code) => {
    shutdown();
    process.exit(code ?? 0);
  });
}

main();
