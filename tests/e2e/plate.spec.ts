// The whole path in a real browser against the built app and its real security policy. The folder dialog cannot be
// clicked by a test, so it returns a folder in the browser's private file system: the same API and the same writes.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

const cms = gunzipSync(readFileSync(path.resolve(import.meta.dirname, '../fixtures/hrrp_rebuilt.csv.gz')));
const csv = (name: string, text: string | Buffer) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });

let outside: string[];
test.beforeEach(async ({ page }) => {
  outside = [];
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost:4310|blob:|data:)/.test(r.url())) outside.push(r.url());
  });
  page.on('pageerror', (e) => outside.push(`page error: ${e.message}`));
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('plate', { create: true });
  });
});
test.afterEach(() => expect(outside).toEqual([]));

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
const read = (page: Page, file: string) =>
  page.evaluate(async (f) => {
    const parts = f.split('/');
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('plate');
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p);
    return (await (await d.getFileHandle(parts.at(-1)!)).getFile()).text();
  }, file);

const toData = async (page: Page) => {
  await page.getByRole('navigation', { name: 'Các bước của dự án' }).getByRole('link', { name: 'Dữ liệu' }).click();
  await expect(page.getByRole('heading', { name: 'Chọn file dữ liệu' })).toBeVisible();
};
async function create(page: Page, slug = 'cms-readmissions') {
  await page.goto('/');
  await page.getByRole('button', { name: 'Chọn thư mục' }).click();
  await page.getByRole('link', { name: 'Tạo dự án' }).click();
  await page.getByRole('textbox', { name: 'Câu hỏi' }).fill('Bệnh viện nên xem lại bệnh nào trước?');
  await page.getByLabel('Ai sẽ dùng').fill('Trưởng phòng chất lượng');
  await page.getByLabel('Tên thư mục').fill(slug);
  await page.getByRole('button', { name: 'Tạo dự án' }).click();
  await expect(page.getByRole('heading', { name: 'Khi nào dự án này' })).toBeVisible();
  await toData(page);
}
const upload = (page: Page, f: ReturnType<typeof csv>) => page.locator('input[type=file]').setInputFiles(f);

test('CMS project: question, data, clean, save, and open again after browser data is cleared', async ({ page }) => {
  await page.goto('/');
  await axe(page);
  await create(page);
  await axe(page);
  await expect(page.getByText('tối đa 500 MB')).toBeVisible();
  await upload(page, csv('hrrp.csv', cms));
  await expect(page.getByText('hrrp.csv, 18.330 dòng, 10 cột')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('row', { name: /Excess Readmission Ratio 6\.610/ })).toBeVisible();
  await axe(page);
  await page.screenshot({ path: 'test-results/data.png', fullPage: true });

  await page.getByRole('main').getByRole('link', { name: 'Làm sạch' }).click();
  await expect(page.getByRole('heading', { name: 'Trong cột Start Date, ngày hay tháng đứng trước?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
  await expect(page.getByText('07/01/2021 là 1 tháng 7, 2021')).toBeVisible();
  await axe(page);
  await page.screenshot({ path: 'test-results/ask.png', fullPage: true });
  await page.getByLabel('Tháng trước').check();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.getByRole('heading', { name: '55,0% số dòng không có Number of Discharges' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Xem các dòng bị thiếu' }).click();
  await expect(page.getByText('20 trên 10.088 dòng')).toBeVisible();
  await axe(page);
  await page.screenshot({ path: 'test-results/clean.png', fullPage: true });

  // Undo one step, bring it back, then save.
  const undo = page.getByRole('button', { name: /^Hoàn tác:/ });
  const n = await undo.count();
  await page.getByRole('button', { name: /^Hoàn tác: Đổi N\/A/ }).click();
  await expect(undo).toHaveCount(n - 1);
  await page.getByRole('button', { name: 'Đưa lại mọi bước' }).click();
  await expect(undo).toHaveCount(n);
  await page.getByRole('button', { name: 'Dùng dữ liệu này' }).click();
  await expect(page.getByText('projects/cms-readmissions/data/clean/cms-readmissions.csv')).toBeVisible({ timeout: 30_000 });

  expect(await read(page, 'projects/cms-readmissions/data/raw/hrrp.csv')).toBe(cms.toString());
  const clean = await read(page, 'projects/cms-readmissions/data/clean/cms-readmissions.csv');
  expect(clean.trim().split('\n')).toHaveLength(18_331);
  expect(JSON.parse(await read(page, 'projects/cms-readmissions/project.json'))).toMatchObject({ step: 'analysis', data: { rows: 18_330 } });

  // US-4: forget everything the browser stores except the folder itself.
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((r) => (indexedDB.deleteDatabase('plate').onsuccess = r));
  }).catch(() => undefined);
  await page.goto('about:blank');
  await page.goto('/');
  const pick = page.getByRole('button', { name: 'Chọn thư mục' });
  await expect(pick.or(page.getByRole('link', { name: /Bệnh viện nên/ }))).toBeVisible();
  if (await pick.isVisible()) await pick.click();
  await expect(page.getByText('Xong 1 trên 7 bước')).toBeVisible();
  await axe(page);
  await page.screenshot({ path: 'test-results/list.png', fullPage: true });
  await page.getByRole('link', { name: /Bệnh viện nên/ }).click();
  await page.getByRole('link', { name: 'Làm sạch' }).click();
  await expect(undo).toHaveCount(n, { timeout: 60_000 });

  await page.getByRole('button', { name: /đổi sang tiếng Anh/ }).click();
  await expect(page.getByRole('heading', { name: '55.0% of rows have no Number of Discharges' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/clean-390.png', fullPage: true });
});

test('a project cannot start without a question and a decision maker', async ({ page }) => {
  await create(page, 'first');
  await page.goto('/#/new');
  await page.getByRole('button', { name: 'Tạo dự án' }).click();
  await expect(page.getByText('Hãy điền mục này')).toHaveCount(2);
  await page.getByRole('textbox', { name: 'Câu hỏi' }).fill('Q');
  await page.getByLabel('Ai sẽ dùng').fill('W');
  await page.getByLabel('Tên thư mục').fill('first');
  await page.getByRole('button', { name: 'Tạo dự án' }).click();
  await expect(page.getByText('Đã có thư mục tên này')).toBeVisible();
  await axe(page);
});

test('bad files get a reason, and the current data stays', async ({ page }) => {
  await create(page);
  await upload(page, csv('empty.csv', ''));
  await expect(page.getByRole('alert')).toContainText('không có dòng dữ liệu nào');
  await upload(page, csv('header.csv', 'a,b\n'));
  await expect(page.getByRole('alert')).toContainText('không có dòng dữ liệu nào');
  await upload(page, csv('x.xlsx', 'x'));
  await expect(page.getByRole('alert')).toContainText('Không đọc được file này');
  await upload(page, csv('old.xls', 'x'));
  await expect(page.getByRole('alert')).toContainText('định dạng cũ hoặc có mật khẩu');
  await upload(page, csv('x.pdf', 'x'));
  await expect(page.getByRole('alert')).toContainText('chưa đọc được loại file này');

  await upload(page, csv('ok.csv', 'id,city\n1,A\n2,B\n2,B\n'));
  await expect(page.getByText('ok.csv, 3 dòng, 2 cột')).toBeVisible({ timeout: 30_000 });
  await upload(page, csv('header.csv', 'a,b\n'));
  await expect(page.getByRole('alert')).toContainText('không có dòng dữ liệu nào');
  await expect(page.getByText('ok.csv, 3 dòng, 2 cột')).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Làm sạch' }).click();
  await expect(page.getByRole('row', { name: /Xóa dòng trùng lặp 3 2/ })).toBeVisible({ timeout: 30_000 });

  // A different file with the same name never replaces the first raw file.
  await page.getByRole('link', { name: 'Dữ liệu', exact: true }).click();
  await page.getByRole('button', { name: 'Đổi file khác' }).click();
  await expect(page.getByText('Đổi file sẽ bỏ các bước')).toBeVisible();
  await upload(page, csv('ok.csv', 'id,city\n9,Z\n'));
  await expect(page.getByText('ok-2.csv, 1 dòng, 2 cột')).toBeVisible({ timeout: 30_000 });
  expect(await read(page, 'projects/cms-readmissions/data/raw/ok.csv')).toBe('id,city\n1,A\n2,B\n2,B\n');
});

test('switching projects never mixes their data', async ({ page }) => {
  await create(page, 'one');
  await upload(page, csv('one.csv', 'id,v\n1,A\n'));
  await expect(page.getByText('one.csv, 1 dòng')).toBeVisible({ timeout: 30_000 });
  await page.goto('/#/new');
  await page.getByRole('textbox', { name: 'Câu hỏi' }).fill('Second?');
  await page.getByLabel('Ai sẽ dùng').fill('W');
  await page.getByRole('button', { name: 'Tạo dự án' }).click();
  await toData(page);
  await upload(page, csv('hrrp.csv', cms));
  await page.goto('/#/p/one/data'); // leave while the large file is being read
  await expect(page.getByText('one.csv, 1 dòng')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(4000);
  await expect(page.getByText('one.csv, 1 dòng')).toBeVisible();
  expect(JSON.parse(await read(page, 'projects/one/project.json')).data.file).toBe('one.csv');
});

test('iPhone: no folder access, so projects stay in the browser and work offline', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => Reflect.set(window, 'showDirectoryPicker', undefined));
  await page.goto('/');
  await expect(page.getByText('không tự đồng bộ')).toBeVisible();
  await axe(page);
  await page.getByRole('link', { name: 'Tạo dự án' }).click();
  await page.getByRole('textbox', { name: 'Câu hỏi' }).fill('Q one?');
  await page.getByLabel('Ai sẽ dùng').fill('W');
  await page.getByRole('button', { name: 'Tạo dự án' }).click();
  await toData(page);
  await expect(page.getByText('TXT tối đa 50 MB')).toBeVisible();
  await upload(page, csv('hrrp.csv', cms));
  await page.getByRole('main').getByRole('link', { name: 'Làm sạch' }).click({ timeout: 60_000 });
  await page.getByLabel('Tháng trước').check();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Dùng dữ liệu này' }).click({ timeout: 60_000 });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Tải file CSV sạch' }).click({ timeout: 60_000 }),
  ]);
  expect(readFileSync((await file.path())!, 'utf8').trim().split('\n')).toHaveLength(18_331);
  await page.screenshot({ path: 'test-results/iphone.png', fullPage: true });

  await page.reload(); // the first load happened before the service worker was in charge
  await expect(page.getByText('Đã lưu dữ liệu sạch trên thiết bị này')).toBeVisible({ timeout: 60_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Đã lưu dữ liệu sạch trên thiết bị này')).toBeVisible({ timeout: 60_000 });
});

test('Excel with two sheets: choose one, clean, save, open again', async ({ page }) => {
  await create(page);
  const book = readFileSync(path.resolve(import.meta.dirname, '../fixtures/hrrp_two_sheets.xlsx'));
  await upload(page, csv('hrrp.xlsx', book));
  await expect(page.getByRole('heading', { name: 'Dùng trang tính nào?' })).toBeVisible({ timeout: 30_000 });
  await axe(page);
  await page.screenshot({ path: 'test-results/sheets.png' });
  await page.getByLabel('HRRP').check();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.getByText('hrrp.xlsx, 18.330 dòng, 10 cột')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('main').getByRole('link', { name: 'Làm sạch' }).click();
  // Excel stores real dates, so there is no day or month question.
  await page.getByRole('button', { name: 'Dùng dữ liệu này' }).click({ timeout: 60_000 });
  await expect(page.getByText('data/clean/cms-readmissions.csv')).toBeVisible({ timeout: 30_000 });
  const clean = await read(page, 'projects/cms-readmissions/data/clean/cms-readmissions.csv');
  expect(clean.trim().split('\n')).toHaveLength(18_331);
  expect(clean).toContain(',010001,AL,');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Hoàn tác: Đổi N\/A/ })).toBeVisible({ timeout: 60_000 });
});

test('JSON and tab-separated files open like CSV', async ({ page }) => {
  await create(page);
  await upload(page, csv('a.json', '{"data":[{"id":"01","v":1},{"id":"02","v":null}]}'));
  await expect(page.getByText('a.json, 2 dòng, 2 cột')).toBeVisible({ timeout: 30_000 });
  await upload(page, csv('b.tsv', 'id\tv\tw\n1\t2\t3\n'));
  await expect(page.getByText('b.tsv, 1 dòng, 3 cột')).toBeVisible({ timeout: 30_000 });
  await upload(page, csv('c.json', '[1,2]'));
  await expect(page.getByRole('alert')).toContainText('không phải một danh sách bản ghi');
  await expect(page.getByText('b.tsv, 1 dòng, 3 cột')).toBeVisible();
});

test('analysis and dashboard: the published Florida answer, then edit, reload and filter', async ({ page }) => {
  await create(page);
  await upload(page, csv('hrrp.csv', cms));
  await page.getByRole('main').getByRole('link', { name: 'Làm sạch' }).click({ timeout: 60_000 });
  await page.getByLabel('Tháng trước').check();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Dùng dữ liệu này' }).click({ timeout: 60_000 });
  await page.getByRole('main').getByRole('link', { name: 'Phân tích' }).click({ timeout: 60_000 });

  await expect(page.getByRole('heading', { level: 1 })).toContainText('có Excess Readmission Ratio trên 1', { timeout: 30_000 });
  await page.getByLabel('Chỉ xem').selectOption('State');
  await page.locator('.controls select').last().selectOption('FL');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('READM-30-HF-HRRP cao nhất: 67,1% có Excess Readmission Ratio trên 1');
  await expect(page.getByText('Tính trên 161 dòng có số liệu.')).toBeVisible();
  await expect(page.getByText('Cùng nhóm này trong toàn bộ dữ liệu là 48,9%.')).toBeVisible();
  await page.getByRole('button', { name: /READM-30-PN/ }).click();
  await expect(page.getByRole('complementary')).toContainText('52,4%');
  await axe(page);
  await page.screenshot({ path: 'test-results/analysis.png', fullPage: true });

  await page.getByRole('link', { name: 'Xem dashboard' }).click();
  await expect(page.getByRole('region', { name: 'Câu trả lời' })).toContainText('READM-30-HF-HRRP cao nhất: 67,1%');
  await expect(page.locator('.dash-chart svg').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.dash-skeleton')).toHaveCount(0, { timeout: 30_000 });
  await axe(page);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/dashboard.png', fullPage: true });

  await page.getByRole('button', { name: 'Chỉnh dashboard' }).click();
  await page.getByRole('button', { name: 'Thêm biểu đồ' }).click();
  const last = page.locator('.dash-panel').last();
  await last.getByLabel('Đo').selectOption('avg:Excess Readmission Ratio');
  await last.getByLabel('So sánh theo').selectOption('State');
  await expect(last.getByRole('heading')).toHaveText('Top 10 State theo Excess Readmission Ratio trung bình');
  await expect(last.locator('svg')).toBeVisible();
  const count = await page.locator('.dash-panel').count();
  await axe(page);
  await page.screenshot({ path: 'test-results/dashboard-edit.png', fullPage: true });
  await page.getByRole('button', { name: 'Xong' }).click();

  await page.reload();
  await expect(page.locator('.dash-panel')).toHaveCount(count, { timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Top 10 State theo Excess Readmission Ratio trung bình' })).toBeVisible();
  const saved = JSON.parse(await read(page, 'projects/cms-readmissions/project.json'));
  expect(saved).toMatchObject({ step: 'dashboard', analysis: { focus: { value: 'FL' } }, clean: { rows: 18_330 } });

  const byCondition = page.locator('.dash-panel', { hasText: 'theo Measure Name' }).first();
  await byCondition.getByRole('button', { name: 'Xem dạng bảng' }).click();
  await byCondition.getByRole('button', { name: /READM-30-HF/ }).click();
  await expect(page.getByRole('button', { name: /Bỏ bộ lọc Measure Name: READM-30-HF/ })).toBeVisible();
  await expect(page.locator('.dash-kpi', { hasText: 'Số dòng' })).toContainText('3.055');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const step of ['dashboard', 'analysis']) {
    await page.goto(`/#/p/cms-readmissions/${step}`);
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: `test-results/${step}-390.png`, fullPage: true });
  }
});

test('a finance file with row numbers and yes/no columns gets a default rate', async ({ page }) => {
  await create(page, 'loans');
  const row = (i: number) => `${i},${i % (i % 2 ? 9 : 5) === 0 ? 'Yes' : 'No'},${i % 2 ? 'No' : 'Yes'},${(i * 7.123456789) % 2000}`;
  await upload(page, csv('loans.csv', ['Column1,default,student,balance', ...Array.from({ length: 900 }, (_, i) => row(i + 1))].join('\n')));
  await page.getByRole('main').getByRole('link', { name: 'Làm sạch' }).click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Dùng dữ liệu này' }).click({ timeout: 30_000 });
  await page.getByRole('main').getByRole('link', { name: 'Phân tích' }).click({ timeout: 30_000 });
  // 90 of 450 students, 50 of 450 others.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('student = Yes cao nhất: 20,0% có default = Yes', { timeout: 30_000 });
  await page.getByRole('link', { name: 'Xem dashboard' }).click();
  await expect(page.locator('.dash-panel').first()).toBeVisible();
  await expect(page.getByText(/Column1/)).toHaveCount(0);
});
