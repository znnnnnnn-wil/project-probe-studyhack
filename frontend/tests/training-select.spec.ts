import { test, expect } from "@playwright/test";

test("窄屏首页下拉切换示例项目并同步预览和练习入口", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.route("**/api/config", (route) => route.fulfill({ json: { modelMode: "demo" } }));
  await page.route("**/api/me", (route) => route.fulfill({ status: 401, json: {} }));
  await page.goto("/");
  const preview = page.getByRole("article", { name: "练习预览" });
  const picker = preview.getByRole("combobox", { name: /切换示例项目/ });
  const options = preview.getByRole("listbox", { name: "切换示例项目" });
  const practice = page.getByRole("link", { name: "开始示例练习" });
  const originalQuestion = await preview.getByRole("heading", { level: 3 }).innerText();

  await picker.click();
  await expect(options.getByRole("option", { selected: true })).toHaveText("校园自习室预约系统");
  const bounds = await options.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  await options.getByRole("option", { name: "课程资料问答助手" }).click();
  await expect(options).toHaveCount(0);
  await expect(picker).toBeFocused();
  await expect(preview.getByRole("heading", { level: 3 })).not.toHaveText(originalQuestion);
  await expect(practice).toHaveAttribute("href", "#/experience?sample=rag");

  await picker.press("ArrowDown");
  await picker.press("End");
  await picker.press("Enter");
  await expect(picker).toContainText("校园通知定时发送服务");
  await expect(practice).toHaveAttribute("href", "#/experience?sample=scheduler");
  await picker.press("Home");
  await picker.press("Escape");
  await expect(options).toHaveCount(0);
  await expect(picker).toContainText("校园通知定时发送服务");
});

for (const width of [1440, 390]) {
  test(`训练选择器支持鼠标、键盘与正确提交 ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const id = "22222222-2222-4222-8222-222222222222";
    let selected = "";
    await page.route("**/api/**", async (route) => {
      const requestUrl = new URL(route.request().url());
      const path = requestUrl.pathname;
      let json;
      if (path === "/api/config")
        json = { modelMode: "demo" };
      else if (path === "/api/me")
        json = { id: "synthetic", username: "选择器验收" };
      else if (path === "/api/training-projects")
        json = [{ key: id, name: "预约系统" }];
      else if (path === "/api/practice-history" || path === "/api/examples/practice-history")
        json = [];
      else if (path === "/api/training-page") {
        selected = requestUrl.searchParams.get("key") || "";
        json = { items: [], total: 0, hasMore: false };
      } else throw Error("未预期接口：" + path);
      await route.fulfill({ json });
    });
    await page.goto("/#/history");
    const filter = page.getByRole("combobox", { name: "筛选训练项目" });
    await expect(filter).toBeEnabled();
    await filter.click();
    await expect(
      page.getByRole("listbox", { name: "筛选训练项目", exact: true }),
    ).toBeVisible();
    await filter.press("End");
    await filter.press("Enter");
    await expect(filter).toContainText("预约系统");
    await expect.poll(() => selected).toBe(id);
    await filter.press("Home");
    await filter.press("Escape");
    await expect(filter).toContainText("预约系统");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await filter.click();
    await page
      .getByRole("heading", { name: "训练记录", exact: true })
      .click();
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await filter.click();
    await page
      .getByRole("option", { name: "全部项目", exact: true })
      .click();
    await expect(filter).toBeFocused();
    await expect.poll(() => selected).toBe("");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
