const fs = require("fs");
const path = require("path");

const PROJECT_DIR = __dirname;
const IMG_DIR = path.join(PROJECT_DIR, "assets", "img");

const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".avif",
  ".bmp",
  ".ico"
]);

const usedImages = new Set();

function normalize(p) {
  return p
    .replace(/\\/g, "/")
    .replace(/^\.\/+/, "")
    .replace(/[?#].*$/, "")
    .toLowerCase();
}

function getAllFiles(dir) {
  let results = [];

  if (!fs.existsSync(dir)) return results;

  for (const item of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath));
    } else {
      results.push(fullPath);
    }
  }

  return results;
}

// --------------------------------------------------
// 1. Saare HTML files
// --------------------------------------------------

const allFiles = getAllFiles(PROJECT_DIR);

const htmlFiles = allFiles.filter(file =>
  [".html", ".htm"].includes(path.extname(file).toLowerCase())
);

console.log(`HTML files found: ${htmlFiles.length}`);

// --------------------------------------------------
// 2. HTML se image references nikalo
// --------------------------------------------------

const imageRegex =
  /(?:src|data-src|data-original)\s*=\s*["']([^"']+)["']/gi;

for (const htmlFile of htmlFiles) {
  const html = fs.readFileSync(htmlFile, "utf8");

  let match;

  while ((match = imageRegex.exec(html)) !== null) {
    let src = match[1].trim();

    // External / base64 images ignore
    if (
      src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("//") ||
      src.startsWith("data:")
    ) {
      continue;
    }

    src = src.split("?")[0].split("#")[0];

    // HTML ke relative path ke according resolve karo
    const absoluteImagePath = path.resolve(
      path.dirname(htmlFile),
      src
    );

    // Check karo image assets/img ke andar hai
    const relativeToImg = path.relative(
      IMG_DIR,
      absoluteImagePath
    );

    // assets/img ke bahar hai to ignore
    if (
      relativeToImg.startsWith("..") ||
      path.isAbsolute(relativeToImg)
    ) {
      continue;
    }

    usedImages.add(normalize(relativeToImg));
  }
}

// --------------------------------------------------
// 3. assets/img ki saari images
// --------------------------------------------------

const imageFiles = getAllFiles(IMG_DIR).filter(file =>
  IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase())
);

const unusedImages = [];

for (const file of imageFiles) {
  const relativePath = normalize(
    path.relative(IMG_DIR, file)
  );

  if (!usedImages.has(relativePath)) {
    unusedImages.push({
      file,
      relativePath
    });
  }
}

// --------------------------------------------------
// 4. Result
// --------------------------------------------------

console.log("\n==============================");
console.log("USED IMAGES");
console.log("==============================");

for (const image of [...usedImages].sort()) {
  console.log("✓", image);
}

console.log("\n==============================");
console.log("UNUSED IMAGES");
console.log("==============================");

for (const image of unusedImages.sort((a, b) =>
  a.relativePath.localeCompare(b.relativePath)
)) {
  console.log("✗", image.relativePath);
}

console.log("\n==============================");
console.log(`Total images : ${imageFiles.length}`);
console.log(`Used images  : ${imageFiles.length - unusedImages.length}`);
console.log(`Unused       : ${unusedImages.length}`);
console.log("==============================\n");

// --------------------------------------------------
// 5. Confirmation
// --------------------------------------------------

if (unusedImages.length === 0) {
  console.log("✅ Koi unused image nahi mili.");
  process.exit(0);
}

const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question(
  "Unused images DELETE karni hain? (yes/no): ",
  answer => {
    if (answer.trim().toLowerCase() !== "yes") {
      console.log("\n❌ Kuch bhi delete nahi kiya.");
      rl.close();
      return;
    }

    // ------------------------------------------------
    // 6. Delete images
    // ------------------------------------------------

    for (const image of unusedImages) {
      try {
        fs.unlinkSync(image.file);
        console.log("Deleted:", image.relativePath);
      } catch (error) {
        console.log(
          "❌ Delete failed:",
          image.relativePath
        );
      }
    }

    // ------------------------------------------------
    // 7. Empty folders delete
    // ------------------------------------------------

    const folders = getAllFiles(IMG_DIR)
      .map(file => path.dirname(file))
      .filter((folder, index, arr) =>
        arr.indexOf(folder) === index
      )
      .sort((a, b) => b.length - a.length);

    for (const folder of folders) {
      if (folder === IMG_DIR) continue;

      try {
        if (fs.readdirSync(folder).length === 0) {
          fs.rmdirSync(folder);
          console.log(
            "Removed empty folder:",
            path.relative(IMG_DIR, folder)
          );
        }
      } catch {}
    }

    console.log("\n✅ Cleanup complete!");
    rl.close();
  }
);
