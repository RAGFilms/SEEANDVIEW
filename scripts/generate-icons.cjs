const sharp = require('sharp');
const toIco = require('to-ico');
const fs = require('fs');
const path = require('path');

async function generate() {
  const svgPath = path.join(__dirname, '../src/assets/logo.svg');
  const svgBuffer = fs.readFileSync(svgPath);

  console.log('Generating 1024x1024 PNG...');
  await sharp(svgBuffer)
    .resize(1024, 1024)
    .png()
    .toFile(path.join(__dirname, '../src/assets/logo.png'));
  console.log('  -> src/assets/logo.png');

  console.log('Generating ICO (16/32/48/64/128/256)...');
  const sizes = [16, 32, 48, 64, 128, 256];
  const pngBuffers = await Promise.all(
    sizes.map(size =>
      sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toBuffer()
    )
  );

  const icoBuffer = await toIco(pngBuffers);
  fs.writeFileSync(path.join(__dirname, '../build/icon.ico'), icoBuffer);
  console.log('  -> build/icon.ico');

  console.log('Done.');
}

generate().catch(err => {
  console.error('Icon generation failed:', err.message);
  process.exit(1);
});
