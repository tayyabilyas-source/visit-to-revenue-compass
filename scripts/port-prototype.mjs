import fs from "node:fs";
import vm from "node:vm";

// Run only the prototype's self-contained sample-data declarations. No DOM or network.
const source = fs.readFileSync("E:/Dev/Strike/prototype.html", "utf8");
const sample = source.slice(source.indexOf("const $="), source.indexOf("const bind="));
const extra = source.slice(
  source.indexOf("let strikeLog="),
  source.indexOf("function activities()"),
);
const templates = source.slice(source.indexOf("const templates="), source.indexOf("let logs="));
const value = vm.runInNewContext(
  `${sample}\n${extra}\n${templates}\nJSON.stringify({staff,customers,leads,visits,absences,actuals,movementData,strikeLog,cfg,types,reasons,modes,stages,products,short,sources,docs,templates})`,
);
fs.mkdirSync("src/data", { recursive: true });
fs.writeFileSync("src/data/sample.json", JSON.stringify(JSON.parse(value), null, 2) + "\n");
const exports = source.slice(source.indexOf("function dvrXml"), source.indexOf("'use strict'"));
fs.mkdirSync("src/domain", { recursive: true });
fs.writeFileSync(
  "src/domain/workbook.ts",
  "// @ts-nocheck\n// XLSX functions copied unchanged from the supplied prototype.\n" +
    exports +
    "\nexport { dvrZip, dvrStyledWorkbook, dvrSaveExcel };\n",
);
fs.mkdirSync("docs/reference", { recursive: true });
fs.copyFileSync("E:/Dev/Strike/prototype.html", "docs/reference/prototype.html");
