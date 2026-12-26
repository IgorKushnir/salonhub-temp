/**
 * Writes `src/database/data/cities.json`. How to get the files: docs/data-model.md, "City list".
 *
 *   pnpm --filter @salonhub/api cities:build <register.xlsx> <UA.txt> <alternate names UA.txt>
 */
import ExcelJS from 'exceljs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  buildCities,
  type CityRow,
  formatCities,
  type Overrides,
  type RegisterRow,
} from './cities.ts';
import { readGeoNames } from './geonames.ts';

const OUTPUT = new URL('../src/database/data/cities.json', import.meta.url);
const OVERRIDES = new URL('./city-overrides.json', import.meta.url);

async function readRegister(path: string): Promise<RegisterRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  const rows: RegisterRow[] = [];
  workbook.worksheets[0]!.eachRow((row) => {
    const cells = [1, 2, 3, 4, 5, 6, 7].map((column) => row.getCell(column).text.trim());
    const codes = cells.slice(0, 5).filter((code) => /^UA\d{17}$/.test(code));
    // Headings have no codes.
    if (codes.length) rows.push({ codes, category: cells[5]!, name: cells[6]! });
  });
  return rows;
}

const [registerPath, placesPath, namesPath] = process.argv.slice(2);
if (!registerPath || !placesPath || !namesPath) {
  throw new Error('Usage: cities:build <register.xlsx> <UA.txt> <alternate names UA.txt>');
}
const cities = buildCities({
  register: await readRegister(registerPath),
  geo: readGeoNames(readFileSync(placesPath, 'utf8'), readFileSync(namesPath, 'utf8')),
  overrides: JSON.parse(readFileSync(OVERRIDES, 'utf8')) as Overrides,
  previous: existsSync(OUTPUT) ? (JSON.parse(readFileSync(OUTPUT, 'utf8')) as CityRow[]) : [],
});
writeFileSync(OUTPUT, formatCities(cities));

const missing = cities.filter((city) => !city.center);
for (const { katottg_code, name, region } of missing) {
  console.log(`No center: ${katottg_code} ${name.ua}, ${region.ua}`);
}
console.log(`${cities.length} places, ${missing.length} without a center`);
