import 'dotenv/config';
import { createApp } from './src/app.js';
import { config } from './src/config.js';
import { closePool } from './src/db.js';

let app;
try {
  app = createApp();
} catch (error) {
  console.error(`Gagal memulai aplikasi: ${error.message}`);
  process.exit(1);
}

const server = app.listen(config.port, config.host, () => {
console.log(`Undian Kendaraan Dinas UNJANI berjalan di http://${config.host}:${config.port}`);
});

server.on('error', (error) => {
  console.error(`Gagal menjalankan server: ${error.message}`);
  process.exitCode = 1;
});

function shutdown() {
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
