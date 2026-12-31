// The business analysis forms in a real browser: fill in, save, open again, and calculate KPIs from the cleaned data.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

const cms = gunzipSync(readFileSync(path.resolve(import.meta.dirname, '../fixtures/hrrp_rebuilt.csv.gz')));
const errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('plate', { create: true });
  });
});
test.afterEach(() => expect(errors).toEqual([]));

const file = async (page: Page, name: string, text?: string) =>
  page.evaluate(
    async ([n, v]) => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('plate', { create: true });
      const d = await (await root.getDirectoryHandle('projects', { create: true })).getDirectoryHandle('cms', { create: true });
      const h = await d.getFileHandle(n!, { create: v !== undefined });
      if (v === undefined) return (await h.getFile()).text();
      const w = await h.createWritable();
      await w.write(v);
      await w.close();
      return '';
    },
    [name, text] as const,
  );
const ba = async (page: Page) => JSON.parse(await file(page, 'ba.json'));
const saved = (page: Page) => expect(page.getByRole('main').getByText('Đã lưu', { exact: true })).toBeVisible();
async function look(page: Page, name: string) {
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await page.screenshot({ path: `test-results/ba-${name}.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/ba-${name}-390.png`, fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
}

test('fill in the forms, define a KPI, finish the steps and open it all again', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Chọn thư mục' }).click();
  await page.getByRole('link', { name: 'Tạo dự án' }).click();
  await page.getByRole('textbox', { name: 'Câu hỏi' }).fill('Bệnh viện nên xem lại bệnh nào trước?');
  await page.getByLabel('Ai sẽ dùng').fill('Trưởng phòng chất lượng');
  await page.getByLabel('Tên thư mục').fill('cms');
  await page.getByRole('button', { name: 'Tạo dự án' }).click();

  await page.getByLabel('Vấn đề cần giải quyết').fill('Chưa biết bệnh nào có tái nhập viện cao nhất.');
  await page.getByRole('button', { name: 'Thêm mục tiêu' }).click();
  await expect(page.getByLabel('Kết quả cần đạt')).toBeFocused();
  await page.getByLabel('Kết quả cần đạt').fill('Chọn được bệnh cần xem trước');
  await page.getByLabel('Đo bằng gì').fill('So sánh tỷ lệ');
  await expect(page.getByText('Chưa có con số nào để đo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Duyệt câu hỏi và mục tiêu' })).toBeDisabled();
  await page.getByLabel('Đo bằng gì').fill('6 tỷ lệ khớp với file gốc');
  await page.getByLabel('Hạn xong').fill('2027-02-21');
  await saved(page);
  await look(page, 'goals');

  await page.getByRole('link', { name: 'Tiếp theo: Phạm vi' }).click();
  await page.getByRole('button', { name: 'Thêm việc làm' }).click();
  await page.keyboard.type('Sáu nhóm bệnh trong file');
  await page.getByRole('button', { name: 'Thêm việc không làm' }).click();
  await page.keyboard.type('Chi phí điều trị');
  await page.getByRole('button', { name: 'Thêm giả định' }).click();
  await page.keyboard.type('Dòng trống là bệnh viện có quá ít ca');
  await page.getByRole('group', { name: 'giả định 1' }).getByLabel('Thông tin này là').selectOption('fact');
  await expect(page.getByText('Ghi nguồn, hoặc đổi thành giả định')).toBeVisible();
  await page.getByRole('textbox', { name: 'Nguồn' }).fill('Trang giải thích của CMS');
  await expect(page.getByText('Ghi nguồn, hoặc đổi thành giả định')).toHaveCount(0);
  await page.getByRole('button', { name: 'Thêm rủi ro' }).click();
  await page.keyboard.type('Nhóm có ít dòng dễ sai lệch');
  await look(page, 'scope');

  await page.getByRole('link', { name: 'Tiếp theo: Stakeholder' }).click();
  await page.getByRole('button', { name: 'Thêm người quyết định: Trưởng phòng chất lượng' }).click();
  await page.getByRole('button', { name: 'Thêm stakeholder' }).click();
  await page.keyboard.type('Bệnh nhân');
  await page.getByRole('group', { name: 'stakeholder 2' }).getByLabel('Ảnh hưởng').selectOption('low');
  await expect(page.locator('.quad', { hasText: 'Cập nhật thường xuyên' })).toContainText('Bệnh nhân');
  await expect(page.locator('.quad', { hasText: 'Làm việc sát' })).toContainText('Trưởng phòng chất lượng');
  await look(page, 'stakeholders');

  await page.getByRole('link', { name: 'Tiếp theo: RACI' }).click();
  await page.getByRole('button', { name: 'Dùng 4 việc mẫu' }).click();
  await expect(page.getByText('Chưa có A')).toHaveCount(4);
  await page.getByLabel('Chốt định nghĩa KPI, Trưởng phòng chất lượng').selectOption('A');
  await expect(page.getByText('Hợp lệ')).toHaveCount(1);
  await page.getByLabel('Chốt định nghĩa KPI, Bệnh nhân').selectOption('A');
  await expect(page.getByText('Có nhiều hơn một A')).toBeVisible();
  await page.getByLabel('Chốt định nghĩa KPI, Bệnh nhân').selectOption('I');
  for (const x of ['Chốt câu hỏi và mục tiêu', 'Làm sạch và phân tích dữ liệu', 'Duyệt dashboard'])
    await page.getByLabel(`${x}, Trưởng phòng chất lượng`).selectOption('A');
  await expect(page.getByText('Hợp lệ')).toHaveCount(4);
  await look(page, 'raci');

  await page.getByRole('link', { name: 'Tiếp theo: Điều cần hỏi' }).click();
  await page.getByRole('button', { name: 'Dùng 4 câu hỏi gợi ý' }).click();
  await page.getByRole('group', { name: 'câu hỏi 2' }).getByLabel('Câu trả lời').fill('Một bệnh viện và một nhóm bệnh');
  await expect(page.getByText('3 câu còn mở, 1 giả định, 0 câu có nguồn')).toBeVisible();
  await look(page, 'asks');
  await page.getByRole('button', { name: 'Duyệt câu hỏi và mục tiêu' }).click();
  await expect(page.getByText('Bước này đã xong.')).toBeVisible();

  await page.getByRole('navigation', { name: 'Các phần' }).getByRole('link', { name: 'Câu hỏi' }).click();
  await expect(page.getByText('Mục tiêu. Đã điền 1 mục')).toBeVisible();
  await look(page, 'question');

  await page.getByRole('link', { name: 'Dữ liệu' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'hrrp.csv', mimeType: 'text/csv', buffer: cms });
  await page.getByRole('link', { name: 'Data dictionary' }).click({ timeout: 60_000 });
  await page.getByLabel('Ý nghĩa: Excess Readmission Ratio').fill('Tái nhập viện thực tế chia cho dự kiến');
  await expect(page.getByRole('row', { name: /Excess Readmission Ratio/ })).toContainText('36,1%');
  await look(page, 'dictionary');

  await page.getByRole('link', { name: 'Tiếp theo: Làm sạch' }).click();
  await page.getByLabel('Tháng trước').check();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Dùng dữ liệu này' }).click({ timeout: 60_000 });
  await page.getByRole('main').getByRole('link', { name: 'Phân tích' }).click({ timeout: 60_000 });
  await page.getByRole('link', { name: 'KPI', exact: true }).click();
  // An entry made by the team must survive what the app writes.
  await file(page, 'kpis.json', JSON.stringify({ data_is_public: true, kpis: [{ id: 'theirs', script: 'analysis/kpis.py', value: 1 }] }));
  await page.getByRole('button', { name: 'Thêm KPI' }).click();
  await page.keyboard.type('Bệnh viện vượt mức dự kiến');
  await page.getByLabel('Ý nghĩa').fill('Tỷ lệ có tái nhập viện cao hơn dự kiến');
  await page.getByLabel('Cách tính').selectOption('share_above:Excess Readmission Ratio');
  await page.getByLabel('Chỉ xem').selectOption('Measure Name');
  await page.locator('.kpi select').nth(2).selectOption('READM-30-HF-HRRP');
  await page.getByLabel('Hướng tốt').selectOption('down');
  await page.getByLabel('Mức mong muốn (%)').fill('45');
  // The published figure for all states.
  await expect(page.locator('.kpi-value')).toContainText('48,9%');
  await expect(page.locator('.kpi-value')).toContainText('Chưa đạt mức mong muốn');
  await saved(page);
  await look(page, 'kpi');
  const kpis = JSON.parse(await file(page, 'kpis.json'));
  expect(kpis).toMatchObject({ data_is_public: true, kpis: [{ id: 'theirs' }, { script: 'plate-app', target: 0.45, good_direction: 'down' }] });
  expect(kpis.kpis[1].value).toBeCloseTo(0.489, 3);

  // The KPI also uses Measure Name, so the data step waits for its meaning.
  await page.getByRole('link', { name: 'Dữ liệu' }).click();
  await page.getByRole('link', { name: /Cột dùng trong KPI/ }).click();
  await page.getByLabel('Ý nghĩa: Measure Name').fill('Nhóm bệnh');
  await expect(page.getByText('Bước này đã xong.')).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await page.getByRole('button', { name: 'Duyệt dashboard' }).click();
  await expect(page.getByText('Bước này đã xong.')).toBeVisible();

  // Leaves at once: the last change must still reach the file.
  await page.getByRole('link', { name: 'Plate, về trang dự án' }).click();
  await expect(page.getByText('Xong 5 trên 7 bước')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Xong 5 trên 7 bước')).toBeVisible();

  // Cleaning again removes the old value and the clean step; the KPI is calculated again.
  await page.getByRole('link', { name: /Bệnh viện nên/ }).click();
  await page.getByRole('link', { name: 'Làm sạch' }).click();
  await page.getByRole('button', { name: /^Hoàn tác: Đổi N\/A/ }).click({ timeout: 60_000 });
  await expect.poll(async () => (await ba(page)).kpis[0].value).toBeNull();
  await page.getByRole('link', { name: 'Phân tích' }).click();
  await page.getByRole('link', { name: 'KPI', exact: true }).click();
  await expect.poll(async () => (await ba(page)).kpis[0].value).not.toBeNull();
  await expect(page.getByText('Mọi KPI đã được tính')).toBeVisible();
});

test('a project from before the forms opens unchanged; a damaged ba.json is never written over', async ({ page }) => {
  await page.goto('/');
  const old = JSON.stringify({
    plate_project: 1, slug: 'cms', question: 'Old project?', decision_maker: 'W', domain: 'finance',
    created: '2026-12-30T00:00:00Z', updated: '2026-12-30T00:00:00Z', step: 'dashboard', data: null, clean: null,
  });
  await file(page, 'project.json', old);
  await page.getByRole('button', { name: 'Chọn thư mục' }).click();
  await expect(page.getByText('Xong 0 trên 7 bước')).toBeVisible();
  await page.getByRole('link', { name: 'Old project?' }).click();
  await expect(page.getByRole('heading', { name: 'Hãy làm sạch dữ liệu trước' })).toBeVisible();
  expect(await file(page, 'project.json')).toBe(old);

  await file(page, 'ba.json', '{ broken');
  await page.goto('/#/p/cms/question/goals');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Không đọc được file ba.json');
  await expect(page.getByRole('button', { name: 'Thêm mục tiêu' })).toHaveCount(0);
  expect(await file(page, 'ba.json')).toBe('{ broken');
});
