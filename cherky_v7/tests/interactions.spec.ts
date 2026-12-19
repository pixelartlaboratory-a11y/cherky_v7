import { test, expect, type Locator, type Page } from "@playwright/test";

async function selection(input: Locator) {
  return input.evaluate((element) => {
    const el = element as HTMLTextAreaElement;
    return [el.selectionStart, el.selectionEnd];
  });
}

async function collapsed(input: Locator) {
  const [start, end] = await selection(input);
  return start === end;
}

async function selectRange(input: Locator, start: number, end: number) {
  await input.evaluate((element, range) => {
    (element as HTMLTextAreaElement).setSelectionRange(range.start, range.end);
  }, { start, end });
}

async function openEmpty(page: Page) {
  await page.addInitScript(() => localStorage.setItem("cholo:walkthrough", "seen"));
  await page.goto("/");
  await page.getByRole("button", { name: "New board", exact: true }).click();
}

async function doubleTap(page: Page, x: number, y: number) {
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(70);
  await page.touchscreen.tap(x, y);
}

async function centre(page: Page, id: string) {
  const box = await page.locator(`[data-card="${id}"]`).boundingBox();
  if (!box) throw new Error(`Missing card ${id}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function boardZoom(page: Page) {
  return page.locator("[data-card]").first().evaluate((card) => {
    return new DOMMatrix(getComputedStyle(card.parentElement!).transform).a;
  });
}

async function openFixture(page: Page, zoom = 1, y = 650, group = false) {
  await page.addInitScript(({ zoom, y, group }) => {
    const card = {
      id: "alpha", x: 195 / zoom, y: y / zoom, w: 210, h: 56,
      text: "Alpha bravo", fontSize: 17, color: "#D8D5CC", layer: "fg",
      groupId: group ? "deck" : null, stack: 0, z: 2, marks: [],
    };
    const second = group
      ? { ...card, id: "beta", text: "Second card", stack: 1, z: 1 }
      : { ...card, id: "beta", text: "Second card", y: (y - 140) / zoom, z: 1 };
    localStorage.clear();
    localStorage.setItem("cholo:walkthrough", "seen");
    localStorage.setItem("cholo:boards", JSON.stringify([{ id: "fixture", name: "Test board", updated: Date.now(), cards: 2 }]));
    localStorage.setItem("cholo:last", "fixture");
    localStorage.setItem("cholo:board:fixture", JSON.stringify({
      cards: [card, second], ver: 2, rel: [], names: group ? { deck: "Deck" } : {},
      view: { zoom, panX: 0, panY: 0 }, zc: 3, exp: {},
    }));
  }, { zoom, y, group });
  await page.goto("/");
  await page.getByRole("button", { name: "Load boards", exact: true }).click();
  await page.getByRole("button", { name: /^Test board/ }).click();
  await expect(page.locator("[data-card]")).toHaveCount(2);
}

test("a rapid tap burst creates only one card and starts with a collapsed caret", async ({ page }) => {
  await openEmpty(page);
  await doubleTap(page, 125, 650);
  for (let i = 0; i < 4; i++) await page.touchscreen.tap(125, 650);
  await page.waitForTimeout(1000);
  await expect(page.locator("[data-card]")).toHaveCount(1);
  const card = page.locator("[data-card]");
  const input = card.locator("textarea");
  await expect(input).toBeFocused();
  await expect(card).toHaveAttribute("data-editing", "true");
  expect(await collapsed(input)).toBe(true);
  await expect(card.locator(".caret-blink")).toBeVisible();
  expect(await boardZoom(page)).toBeCloseTo(1, 2);
  await page.keyboard.insertText("A new thought");
  await expect(input).toHaveValue("A new thought");
  await expect(page.locator(".menu-mark")).toHaveCount(0);
});

test("single taps select without editing, while a double tap opens an unselected insertion point", async ({ page }) => {
  await openFixture(page);
  const card = page.locator('[data-card="alpha"]');
  let p = await centre(page, "alpha");
  await page.touchscreen.tap(p.x, p.y);
  await expect(page.getByRole("button", { name: "Duplicate", exact: true })).toBeVisible();
  await expect(card).toHaveAttribute("data-editing", "false");
  await expect(card.locator("textarea")).toHaveAttribute("readonly", "");
  await expect(card.locator(".caret-blink")).toBeHidden();
  await expect(card.locator("textarea")).not.toBeFocused();
  await page.waitForTimeout(450);
  await page.touchscreen.tap(p.x, p.y);
  await expect(card).toHaveAttribute("data-editing", "false");
  await page.waitForTimeout(450);
  p = await centre(page, "alpha");
  await doubleTap(page, p.x, p.y);
  await page.waitForTimeout(1000);
  const input = card.locator("textarea");
  await expect(input).toBeFocused();
  expect(await selection(input)).toEqual([11, 11]);
  await page.keyboard.insertText("!");
  await expect(input).toHaveValue("Alpha bravo!");
  expect(await page.locator('[data-card="beta"] > div').first().evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await expect(page.getByRole("button", { name: /highlight|^copy$|^cut$|^paste$/i })).toHaveCount(0);
});

test("text ranges and native editing are enabled by a long press, not by entering type mode", async ({ page, context }) => {
  await openFixture(page);
  let p = await centre(page, "alpha");
  await doubleTap(page, p.x, p.y);
  await page.waitForTimeout(900);
  const input = page.locator('[data-card="alpha"] textarea');
  await selectRange(input, 0, 5);
  await expect.poll(() => collapsed(input)).toBe(true);
  expect(await input.evaluate((el) => {
    return el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  })).toBe(false);

  p = await centre(page, "alpha");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y }] });
  await page.waitForTimeout(600);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  // Headless Chromium has no mobile OS selection UI. Check that native ranges
  // and an uncancelled context menu are permitted after the held gesture.
  await selectRange(input, 0, 5);
  await page.waitForTimeout(150);
  expect(await selection(input)).toEqual([0, 5]);
  expect(await input.evaluate((el) => {
    return el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  })).toBe(true);
  await expect(page.getByRole("button", { name: /highlight|^copy$|^cut$|^paste$/i })).toHaveCount(0);
  await expect(page.locator('[data-card="alpha"] .caret-blink')).toBeHidden();

  await page.touchscreen.tap(20, 780);
  await page.waitForTimeout(900);
  p = await centre(page, "alpha");
  await doubleTap(page, p.x, p.y);
  await expect(input).toBeFocused();
  expect(await selection(input)).toEqual([11, 11]);
});

test("the creation guard resets for the next deliberate new card", async ({ page }) => {
  await openEmpty(page);
  await doubleTap(page, 120, 650);
  await page.waitForTimeout(1000);
  await page.keyboard.insertText("First thought");
  await page.touchscreen.tap(20, 780);
  await page.waitForTimeout(900);
  await doubleTap(page, 120, 180);
  await expect(page.locator("[data-card]")).toHaveCount(2);
  await expect(page.locator('[data-editing="true"] textarea')).toBeFocused();
  await page.keyboard.insertText("Second thought");
  await expect(page.locator('[data-editing="true"] textarea')).toHaveValue("Second thought");
});

test("visiting the main menu does not put a selected mobile card into typing mode", async ({ page }) => {
  await openFixture(page);
  const p = await centre(page, "alpha");
  await page.touchscreen.tap(p.x, p.y);
  await page.getByRole("button", { name: "Main menu", exact: true }).click();
  await expect(page.getByRole("button", { name: "New board", exact: true })).toBeVisible();
  await expect(page.locator('[data-card="alpha"] textarea')).not.toBeFocused();
  await expect(page.locator('[data-editing="true"]')).toHaveCount(0);
});

for (const [zoom, y, shouldZoom] of [
  [1, 650, false],
  [0.4, 220, false],
  [0.45, 650, false],
  [0.4, 422, false],
  [0.4, 650, true],
] as const) {
  test(`typing zoom at ${zoom * 100}%, card y=${y}: ${shouldZoom ? "reduced zoom" : "no zoom"}`, async ({ page }) => {
    await openFixture(page, zoom, y);
    const p = await centre(page, "alpha");
    await doubleTap(page, p.x, p.y);
    await expect(page.locator('[data-card="alpha"] textarea')).toBeFocused();
    const previousTarget = 390 * 0.88 / 210;
    const expected = shouldZoom ? zoom + (previousTarget - zoom) * 0.65 : zoom;
    await expect.poll(async () => Math.abs(await boardZoom(page) - expected)).toBeLessThan(0.008);
    await page.touchscreen.tap(20, 780);
    await expect.poll(async () => Math.abs(await boardZoom(page) - zoom)).toBeLessThan(0.008);
  });
}

test("a cancelled touch and a drag that returns to its start are not creation taps", async ({ page, context }) => {
  await openEmpty(page);
  const cdp = await context.newCDPSession(page);
  await page.touchscreen.tap(120, 600);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 120, y: 600 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await page.touchscreen.tap(120, 600);
  await expect(page.locator("[data-card]")).toHaveCount(0);
  await page.waitForTimeout(400);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 120, y: 600 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 160, y: 600 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 120, y: 600 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.touchscreen.tap(120, 600);
  await expect(page.locator("[data-card]")).toHaveCount(0);
});

test("pinching while typing zooms the board and leaves the text size alone", async ({ page, context }) => {
  await openFixture(page, 1, 300);
  const p = await centre(page, "alpha");
  await doubleTap(page, p.x, p.y);
  await page.waitForTimeout(1000);
  const before = await boardZoom(page);
  const cdp = await context.newCDPSession(page);
  const points = (distance: number) => [{ x: 195 - distance, y: 295, id: 1 }, { x: 195 + distance, y: 295, id: 2 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(35) });
  for (let distance = 40; distance <= 90; distance += 5) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(distance) });
    await page.waitForTimeout(20);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect(await page.locator('[data-card="alpha"] textarea').evaluate((el) => parseFloat(el.style.fontSize))).toBe(17);
  expect(await boardZoom(page)).toBeGreaterThan(before * 1.3);
  await expect(page.locator("[data-card]")).toHaveCount(2);
});

test("a deck still selects once and a held type activation cannot click Duplicate", async ({ page, context }) => {
  await openFixture(page, 1, 400, true);
  let p = await centre(page, "alpha");
  await page.touchscreen.tap(p.x, p.y);
  await expect(page.getByRole("button", { name: "Ungroup", exact: true })).toBeVisible();
  await expect(page.locator('[data-editing="true"]')).toHaveCount(0);
  const cdp = await context.newCDPSession(page);
  p = await centre(page, "alpha");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y }] });
  await page.waitForTimeout(600);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(1000);
  await expect(page.locator("[data-card]")).toHaveCount(2);
  await expect(page.locator('[data-editing="true"]')).toHaveCount(1);
  const boxes = await page.locator("[data-card]").evaluateAll((cards) => cards.map((el) => el.getBoundingClientRect().x));
  expect(Math.abs(boxes[0] - boxes[1])).toBeLessThan(2);
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

  test("double-click creates once and native keyboard editing stays available", async ({ page }) => {
    await openEmpty(page);
    await page.mouse.dblclick(450, 300);
    await expect(page.locator("[data-card]")).toHaveCount(1);
    const input = page.locator("[data-card] textarea");
    await expect(input).toBeFocused();
    await page.keyboard.insertText("Native editing");
    await page.keyboard.press("Control+a");
    expect(await selection(input)).toEqual([0, 14]);
    await page.keyboard.insertText("Replacement");
    await expect(input).toHaveValue("Replacement");
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+x");
    await expect(input).toHaveValue("");
    await page.keyboard.press("Control+v");
    await expect(input).toHaveValue("Replacement");
    await expect(page.getByRole("button", { name: /highlight|^copy$|^cut$|^paste$/i })).toHaveCount(0);
  });
});
async function touchDrag(page: Page, context: import("@playwright/test").BrowserContext, from: { x: number; y: number }, to: { x: number; y: number }, holdMs: number) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  await page.waitForTimeout(holdMs);
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(250);
}

const rect = async (page: Page, id: string) => {
  const b = await page.locator(`[data-card="${id}"]`).boundingBox();
  if (!b) throw new Error("no card " + id);
  return b;
};

test("a single touch never moves a card: it pans the board; hold first, then drag, to move a card", async ({ page, context }) => {
  await openFixture(page, 1, 650);
  const a0 = await rect(page, "alpha");
  const b0 = await rect(page, "beta");
  const from = { x: a0.x + a0.width / 2, y: a0.y + a0.height / 2 };
  // a quick drag that starts on a card: the board pans, the cards keep their places relative to each other
  await touchDrag(page, context, from, { x: from.x, y: from.y - 120 }, 0);
  const a1 = await rect(page, "alpha");
  const b1 = await rect(page, "beta");
  expect(Math.abs(a1.y - (a0.y - 120))).toBeLessThan(3);
  expect(Math.abs(a1.y - b1.y - (a0.y - b0.y))).toBeLessThan(1);
  // held first: the card is lifted and follows the finger, the other card stays
  const from2 = { x: a1.x + a1.width / 2, y: a1.y + a1.height / 2 };
  await touchDrag(page, context, from2, { x: from2.x - 50, y: from2.y + 90 }, 560);
  const a2 = await rect(page, "alpha");
  const b2 = await rect(page, "beta");
  expect(Math.abs(b2.y - b1.y)).toBeLessThan(1);
  expect(Math.abs(b2.x - b1.x)).toBeLessThan(1);
  expect(a2.y - a1.y).toBeGreaterThan(60);
  expect(a1.x - a2.x).toBeGreaterThan(30);
});

test("with a card selected, tapping another card picks both; more taps add or take out", async ({ page }) => {
  await openFixture(page, 1, 650);
  const pa = await centre(page, "alpha");
  await page.touchscreen.tap(pa.x, pa.y);
  await expect(page.getByRole("button", { name: "Duplicate", exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  const pb = await centre(page, "beta");
  await page.touchscreen.tap(pb.x, pb.y);
  await expect(page.getByRole("button", { name: "Make a group of the selected cards" })).toBeEnabled();
  await expect(page.locator('[data-editing="true"]')).toHaveCount(0);
  await page.waitForTimeout(450);
  await page.touchscreen.tap(pb.x, pb.y); // (a tap on a picked card takes it out again)
  await expect(page.getByRole("button", { name: "Make a group of the selected cards" })).toBeDisabled();
});

test("the A button opens a slider; sliding hides the rest of the bar and changes the text size", async ({ page, context }) => {
  await openFixture(page, 1, 500);
  const p = await centre(page, "alpha");
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(300);
  const size = () => page.locator('[data-card="alpha"] textarea').evaluate((el) => parseFloat(el.style.fontSize));
  expect(await size()).toBe(17);
  await page.getByRole("button", { name: "Text size", exact: true }).click();
  const slider = page.getByRole("slider");
  await expect(slider).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
  const box = (await slider.boundingBox())!;
  const left = box.x + 28;
  const right = box.x + box.width - 28;
  const y = box.y + box.height / 2;
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: left + (right - left) / 2, y }] });
  await page.waitForTimeout(80);
  // while sliding: only the A button is left of the bar
  await expect(page.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Duplicate", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Text size", exact: true })).toBeVisible();
  const mid = await size();
  expect(mid).toBeGreaterThan(20);
  expect(mid).toBeLessThan(31);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: right + 40, y: y + 50 }] });
  await page.waitForTimeout(80);
  expect(await size()).toBe(44);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: left - 40, y }] });
  await page.waitForTimeout(80);
  expect(await size()).toBe(11);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(150);
  // the bar is back, the card keeps its new size, and the card is still only selected (not typed in)
  await expect(page.getByRole("button", { name: "Delete", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Duplicate", exact: true })).toBeVisible();
  expect(await size()).toBe(11);
  await expect(page.locator('[data-editing="true"]')).toHaveCount(0);
});

test("the button bar stays under its card whenever the board is panned, even off the screen", async ({ page, context }) => {
  await openFixture(page, 1, 760);
  const p = await centre(page, "alpha");
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForTimeout(700);
  const gap = async () => {
    const card = await rect(page, "alpha");
    const del = (await page.getByRole("button", { name: "Delete", exact: true }).boundingBox())!;
    return { gap: del.y + del.height / 2 - (card.y + card.height), bar: del.y, h: 844, cx: del.x + del.width / 2 - (card.x + card.width / 2) };
  };
  const g0 = await gap();
  expect(g0.bar).toBeLessThan(844); // (the board glided up so that the bar is in reach)
  const seen: number[] = [g0.gap];
  let offscreen = false;
  for (const dy of [90, 200, 200]) {
    await touchDrag(page, context, { x: 30, y: 300 }, { x: 30, y: 300 + dy }, 0);
    const g = await gap();
    seen.push(g.gap);
    if (g.bar > 844) offscreen = true;
    expect(Math.abs(g.cx - g0.cx)).toBeLessThan(1.5); // (and it stays centred under the card, sideways too)
  }
  expect(offscreen).toBe(true);
  for (const x of seen) expect(Math.abs(x - seen[0])).toBeLessThan(1.5);
});

test("entering and leaving type mode glides once, with a keyboard that slides in and out", async ({ page }) => {
  await page.addInitScript(() => {
    const vv = window.visualViewport!;
    let kb = 0;
    Object.defineProperty(vv, "height", { get: () => window.innerHeight - kb, configurable: true });
    Object.defineProperty(vv, "offsetTop", { get: () => 0, configurable: true });
    const slide = (target: number, ms: number) => {
      const from = kb;
      const t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        kb = from + (target - from) * (1 - Math.pow(1 - k, 3));
        vv.dispatchEvent(new Event("resize"));
        if (k < 1) requestAnimationFrame(step);
      };
      step();
    };
    document.addEventListener("focusin", (e) => { if ((e.target as HTMLElement).tagName === "TEXTAREA") slide(336, 280); });
    document.addEventListener("focusout", () => setTimeout(() => { if (document.activeElement?.tagName !== "TEXTAREA") slide(0, 250); }, 30));
  });
  await openFixture(page, 1, 690);
  await page.evaluate(() => {
    const w = window as unknown as { __s: number[][] };
    w.__s = [];
    const el = document.querySelector('[data-card="alpha"]')!;
    const loop = () => {
      const r = el.getBoundingClientRect();
      w.__s.push([performance.now(), r.x, r.y, r.width]);
      requestAnimationFrame(loop);
    };
    loop();
  });
  const stamp = () => page.evaluate(() => performance.now());
  const p = await centre(page, "alpha");
  const t0 = await stamp();
  await doubleTap(page, p.x, p.y);
  await page.waitForTimeout(1500);
  const t1 = await stamp();
  await page.touchscreen.tap(372, 420);
  await page.waitForTimeout(1500);
  const t2 = await stamp();
  const samples = await page.evaluate(() => (window as unknown as { __s: number[][] }).__s);
  const turns = (from: number, to: number) => {
    const ys = samples.filter((s) => s[0] >= from && s[0] <= to).map((s) => s[2]);
    let dir = 0;
    let n = 0;
    let last = ys[0];
    for (const y of ys) {
      const d = y - last;
      if (Math.abs(d) < 0.4) continue;
      const sgn = Math.sign(d);
      if (dir !== 0 && sgn !== dir) n++;
      dir = sgn;
      last = y;
    }
    return { n, ys };
  };
  const enter = turns(t0, t1);
  const leave = turns(t1, t2);
  expect(enter.n).toBe(0); // (up, once: it never goes back and forth while the keyboard comes up)
  expect(leave.n).toBe(0); // (back down, once)
  // it ends above the keyboard (about 844 - 336), with its buttons, and the sideways place never drifts
  const rest = enter.ys[enter.ys.length - 1];
  expect(rest + 56 + 60).toBeLessThan(844 - 336);
  const xs = samples.map((s) => s[1]);
  expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(2);
  expect(Math.abs(leave.ys[leave.ys.length - 1] - 690 + 28)).toBeLessThan(2);
});
