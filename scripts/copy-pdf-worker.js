const fs = require('fs/promises');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const workerSource = path.join(projectRoot, 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.min.mjs');
const workerDestination = path.join(projectRoot, 'public', 'pdf.worker.min.mjs');

async function main() {
  await fs.copyFile(workerSource, workerDestination);
}

main().catch((error) => {
  console.error('Unable to prepare the PDF parser worker:', error.message);
  process.exitCode = 1;
});
