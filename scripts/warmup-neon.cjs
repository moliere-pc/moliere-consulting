// Warmup Neon : attend que la DB se réveille (jusqu'a 120s) puis exit 0.
// Usage : node scripts/warmup-neon.cjs
require("dotenv").config();
const { PrismaClient } = require("@prisma/client");

async function main() {
  const prisma = new PrismaClient();
  const start = Date.now();
  let ok = false;
  for (let i = 0; i < 24; i++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      ok = true;
      break;
    } catch (e) {
      const elapsed = Math.round((Date.now() - start) / 1000);
      process.stdout.write(`\r  [${elapsed}s] Neon dort encore... (tentative ${i + 1})   `);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  await prisma.$disconnect();
  console.log("");
  if (ok) {
    console.log(`✅ Neon réveillé en ${Math.round((Date.now() - start) / 1000)}s`);
    process.exit(0);
  } else {
    console.error("❌ Neon ne répond pas après 120s");
    process.exit(1);
  }
}
main();
