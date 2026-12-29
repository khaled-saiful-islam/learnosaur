import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test";
import { newParent, typeIn } from "./family";
import { expectNothingCutOff, setTextSize } from "./looks";

const noInternet = (page: Page) =>
  page.getByRole("heading", { name: "We can't find the internet" });
const tryAgain = (page: Page) => page.getByRole("button", { name: "Try again" });

/** The offline page is stored soon after someone's first visit. */
const waitUntilStored = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

/** Lose the internet, then open the page again. */
async function reloadOffline(page: Page, context: BrowserContext) {
  await waitUntilStored(page);
  await context.setOffline(true);
  await page.reload();
  await expect(noInternet(page)).toBeVisible();
}

async function fillInChild(page: Page, nickname: string) {
  await typeIn(page.getByLabel("Nickname"), nickname);
  await page.getByRole("radio", { name: "Stegosaurus" }).check();
  await page.getByRole("radio", { name: "3", exact: true }).check();
  await typeIn(page.getByLabel("PIN"), "1234");
}
const save = (page: Page) => page.getByRole("button", { name: "Save" }).click();

test.describe("installing", () => {
  type Icon = { src: string; sizes: string; type: string; purpose: string };

  /** What the file really is, whatever the manifest says. */
  const lookAt = (page: Page, src: string) =>
    page.evaluate(async (address) => {
      const reply = await fetch(address);
      const { width, height } = await createImageBitmap(await reply.blob());
      return `${reply.headers.get("content-type") ?? ""} ${String(width)}x${String(height)}`;
    }, src);

  test("the browser offers to install it, with our name and icons", async ({ page }) => {
    await page.goto("/");
    const address = await page.locator("link[rel=manifest]").getAttribute("href");
    const reply = await page.request.get(address ?? "");
    expect(reply.headers()["content-type"]).toContain("application/manifest+json");
    const manifest = (await reply.json()) as { icons: Icon[] };
    expect(manifest).toMatchObject({
      name: "Learnosaur",
      short_name: "Learnosaur",
      start_url: "/",
      display: "standalone",
      theme_color: "#d5e4d8",
      background_color: "#d5e4d8",
    });
    expect(manifest.icons.map(({ sizes, purpose }) => `${purpose} ${sizes}`)).toEqual([
      "any 192x192",
      "any 512x512",
      "maskable 512x512",
    ]);
    for (const { src, type, sizes } of manifest.icons)
      expect(await lookAt(page, src), src).toBe(`${type} ${sizes}`);

    // Tests use private windows, and nothing can be installed from those. So open a normal one.
    const window = await chromium.launchPersistentContext("", { channel: "chromium" });
    const normal = await window.newPage();
    await normal.goto(page.url());
    const browser = await window.newCDPSession(normal);
    const { installabilityErrors } = await browser.send("Page.getInstallabilityErrors");
    expect(installabilityErrors).toEqual([]);
    await window.close();
  });

  test("the tab and an iPhone's home screen have icons too", async ({ page }) => {
    await page.goto("/");
    for (const [rel, size] of [
      ["icon", "96x96"],
      ["apple-touch-icon", "180x180"],
    ] as const) {
      const src = await page.locator(`link[rel=${rel}]`).getAttribute("href");
      expect(await lookAt(page, src ?? ""), rel).toBe(`image/png ${size}`);
    }
    await expect(page.locator("meta[name=theme-color]")).toHaveAttribute("content", "#d5e4d8");
  });

  /** The device may cut an icon to any shape, but it always keeps a circle 80% as wide. */
  test("no part of the egg is cut off by a round icon", async ({ page }) => {
    await page.goto("/");
    const { egg, outside, clear } = await page.evaluate(async () => {
      const reply = await fetch("/icons/maskable-512.png");
      const picture = await createImageBitmap(await reply.blob());
      const paper = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
      if (!paper) throw new Error("This browser can't draw.");
      paper.drawImage(picture, 0, 0);
      const { data } = paper.getImageData(0, 0, picture.width, picture.height);
      const middle = picture.width / 2;
      const isEgg = (at: number) =>
        ["33,66,61", "239,192,106", "201,99,74"].includes(data.slice(at, at + 3).join());
      const found = { egg: 0, outside: 0, clear: 0 };
      for (let at = 0; at < data.length; at += 4) {
        const x = ((at / 4) % picture.width) + 0.5 - middle;
        const y = Math.floor(at / 4 / picture.width) + 0.5 - middle;
        if (data[at + 3] !== 255) found.clear += 1;
        if (!isEgg(at)) continue;
        found.egg += 1;
        if (Math.hypot(x, y) > picture.width * 0.4) found.outside += 1;
      }
      return found;
    });
    expect(egg).toBeGreaterThan(512 * 512 * 0.15);
    expect(outside).toBe(0);
    expect(clear, "see-through dots, which turn black on some phones").toBe(0);
  });

  test("the icons are up to date with the drawing they're made from", async ({ page }) => {
    await page.goto("/");
    const difference = await page.evaluate(async () => {
      const SIZE = 512;
      const dots = async (src: string) => {
        const picture = new Image(SIZE, SIZE);
        picture.src = src;
        await picture.decode();
        const paper = new OffscreenCanvas(SIZE, SIZE).getContext("2d");
        paper?.drawImage(picture, 0, 0, SIZE, SIZE);
        return paper?.getImageData(0, 0, SIZE, SIZE).data ?? new Uint8ClampedArray();
      };
      const [drawing, icon] = await Promise.all([
        dots("/icons/icon.svg"),
        dots("/icons/maskable-512.png"),
      ]);
      return drawing.reduce((sum, dot, i) => sum + Math.abs(dot - (icon[i] ?? 0)), 0) / icon.length;
    });
    expect(difference).toBeLessThan(0.5);
  });
});

test.describe("without internet", () => {
  test("opening or reloading a page shows the message", async ({ page, context }) => {
    await page.goto("/sign-in");
    await reloadOffline(page, context);
    await expect(page).toHaveURL("/sign-in");
    await expect(page).toHaveTitle("No internet | Learnosaur");
    await expect(page.getByRole("img", { name: "Learnosaur" })).toBeVisible();

    const other = await context.newPage();
    await other.goto("/sign-up");
    await expect(noInternet(other)).toBeVisible();
  });

  test("the message has its fonts and pictures, and fits every screen", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await reloadOffline(page, context);
    const missing = await page.evaluate(async () => {
      await document.fonts.ready;
      return [
        ...[...document.fonts].filter(({ status }) => status !== "loaded").map((it) => it.family),
        ...[...document.images].filter((it) => it.naturalWidth === 0).map((it) => it.src),
        ...(document.fonts.size === 2 && document.images.length === 2 ? [] : ["one isn't used"]),
      ];
    });
    expect(missing).toEqual([]);
    for (const [width, height] of [
      [375, 667],
      [390, 844],
      [768, 1024],
      [1366, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      const where = `at ${String(width)} x ${String(height)}`;
      const scrolls = () =>
        page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
      expect.soft(await scrolls(), `it scrolls ${where}`).toBe(false);
      await expect.soft(tryAgain(page), where).toBeInViewport({ ratio: 1 });
    }
    expect((await tryAgain(page).boundingBox())?.height).toBeGreaterThanOrEqual(64);
    for (const percent of [100, 200]) {
      await setTextSize(page, percent);
      await expectNothingCutOff(page);
    }
  });

  test("Try again says that it looked", async ({ page, context }) => {
    await page.goto("/");
    await reloadOffline(page, context);
    await tryAgain(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toHaveText("Looking…");
    await expect(page.getByRole("status")).toHaveText("Still no internet. We'll keep looking.");
    await expectNothingCutOff(page);
    await expect(noInternet(page)).toBeVisible();
  });

  test("the server's own replies are left alone", async ({ page, context }) => {
    await page.goto("/");
    await waitUntilStored(page);
    await context.setOffline(true);
    await expect(page.goto("/api/health")).rejects.toThrow("ERR_INTERNET_DISCONNECTED");
  });
});

test.describe("when the page arrives but the app doesn't", () => {
  const signIn = (page: Page) => page.getByRole("button", { name: "Sign in" });

  /** Put a tag in the page's head, as a browser add-on would. */
  async function addToPage(page: Page, tag: string) {
    await page.route("/sign-in", async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace("</head>", `${tag}</head>`);
      await route.fulfill({ response, body });
    });
  }

  // On a first visit, so nothing is stored yet.
  for (const missing of ["main.tsx", "App.tsx"])
    test(`without ${missing} there's a message, until it opens by itself`, async ({ page }) => {
      await page.route(`**/${missing}*`, (route) => route.abort());
      await page.goto("/sign-in");
      await expect(noInternet(page)).toBeVisible();
      await expect(signIn(page)).toBeHidden();
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await expectNothingCutOff(page);
        // The browser's own white edge would show around it.
        expect((await page.locator("#no-app").boundingBox())?.width).toBe(width);
      }
      await page.unrouteAll();
      await expect(signIn(page)).toBeVisible({ timeout: 10_000 });
      await expect(noInternet(page)).toBeHidden();
    });

  test("it keeps looking, but not in a hurry once opening again didn't help", async ({ page }) => {
    // Ten times as fast: it looks every half second, and then every 3 seconds.
    await page.addInitScript(() => {
      const setTimeout = window.setTimeout.bind(window);
      window.setTimeout = ((then: () => void, ms: number) =>
        setTimeout(then, ms / 10)) as typeof window.setTimeout;
    });
    let looks = 0;
    let internet = false;
    await page.route("**/main.tsx*", (route) => route.abort());
    await page.route("/", async (route) => {
      looks += 1;
      await (internet ? route.continue() : route.abort());
    });
    await page.goto("/sign-in");
    await expect.poll(() => looks).toBeGreaterThanOrEqual(3);
    const opensAgain = page.waitForEvent("load");
    internet = true;
    await opensAgain;
    await expect(noInternet(page)).toBeVisible();
    const before = looks;
    await page.waitForTimeout(2_000);
    expect(looks).toBe(before);
    await expect.poll(() => looks).toBe(before + 1);
  });

  test("Try again opens it at the same address", async ({ page }) => {
    await page.route("**/main.tsx*", (route) => route.abort());
    await page.goto("/sign-in");
    await page.unrouteAll();
    await tryAgain(page).click();
    await expect(signIn(page)).toBeVisible({ timeout: 3_000 });
    await expect(page).toHaveURL("/sign-in");
  });

  test("a line that hangs gets the message too, and the app replaces it", async ({ page }) => {
    let arrive = () => {};
    const hanging = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    await page.clock.install();
    await page.route("**/main.tsx*", async (route) => {
      await hanging;
      await route.continue();
    });
    await page.goto("/sign-in", { waitUntil: "commit" });
    await expect(noInternet(page)).toBeHidden();
    await page.clock.fastForward(10_000);
    await expect(noInternet(page)).toBeVisible();
    arrive();
    await expect(signIn(page)).toBeVisible();
    await expect(noInternet(page)).toBeHidden();
  });

  // The host may add a script of its own to every page, at our address.
  test("a page that was looking doesn't reload once the app is open", async ({ page }) => {
    await addToPage(page, '<script src="/not-there.js"></script>');
    await page.route("/not-there.js", (route) => route.abort());
    await page.clock.install();
    await page.goto("/sign-in");
    await typeIn(page.getByLabel("Your email"), "mum@mail.com");
    await page.clock.fastForward(60_000);
    await page.waitForTimeout(500);
    await expect(page.getByLabel("Your email")).toHaveValue("mum@mail.com");
    await expect(noInternet(page)).toBeHidden();
  });

  // Browser add-ons put their own files in the page, and those can fail at any time.
  test("somebody else's lost file changes nothing", async ({ page }) => {
    await page.route("https://add-on.example/**", (route) => route.abort());
    await addToPage(page, '<script src="https://add-on.example/early.js"></script>');
    await page.clock.install();
    await page.goto("/sign-in");
    await typeIn(page.getByLabel("Your email"), "mum@mail.com");
    for (const address of ["https://add-on.example/late.js", "/not-there.js"])
      await page.evaluate(
        (src) =>
          new Promise((resolve) => {
            const script = document.createElement("script");
            script.type = "module";
            script.onerror = resolve;
            script.src = src;
            document.head.append(script);
          }),
        address,
      );
    await page.clock.fastForward(60_000);
    await page.waitForTimeout(500);
    await expect(noInternet(page)).toBeHidden();
    await expect(page.getByLabel("Your email")).toHaveValue("mum@mail.com");
    // Between two pages the app is empty for a moment, and the message mustn't flash.
    await page.evaluate(() => document.getElementById("root")?.replaceChildren());
    await expect(noInternet(page)).toBeHidden();
  });
});

test.describe("when the internet is back", () => {
  /** The offline page also looks every few seconds, which would hide that something else broke. */
  const stopTimer = (page: Page) =>
    page.addInitScript(() => {
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    });

  test("the page they were on opens by itself", async ({ page, context }) => {
    await stopTimer(page);
    await newParent(page);
    await reloadOffline(page, context);
    await context.setOffline(false);
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(page).toHaveURL("/parent");
  });

  /** The device can be on the Wi-Fi all along while nothing gets through. */
  async function cutOff(page: Page, context: BrowserContext) {
    await page.goto("/sign-in");
    await waitUntilStored(page);
    await context.route("**/*", (route) => route.abort());
    await page.reload();
    await expect(noInternet(page)).toBeVisible();
  }

  test("it notices even if the device never said it was offline", async ({ page, context }) => {
    await cutOff(page, context);
    await context.unroute("**/*");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 10_000 });
  });

  test("a page that opens slowly isn't started again and again", async ({ page, context }) => {
    await page.addInitScript(() => {
      const setInterval = window.setInterval.bind(window);
      window.setInterval = ((look: () => void, ms: number) =>
        setInterval(look, ms / 10)) as typeof window.setInterval;
    });
    await cutOff(page, context);
    await context.unroute("**/*");
    let asked = 0;
    await context.route("/sign-in", async (route) => {
      asked += 1;
      await page.waitForTimeout(2_000);
      await route.continue();
    });
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 10_000 });
    expect(asked).toBe(1);
  });

  test("Try again opens the page, and doesn't give up while it's slow", async ({
    page,
    context,
  }) => {
    await stopTimer(page);
    await cutOff(page, context);
    await context.unroute("**/*");
    await context.route("/sign-in", async (route) => {
      await page.waitForTimeout(1_500);
      await route.continue();
    });
    // Kept here, because the page itself forgets everything when somebody has to sign in (ACC-13).
    const said: string[] = [];
    await page.exposeFunction("remember", (words: string) => void said.push(words));
    await page.getByRole("status").evaluate((status) => {
      const { remember } = window as unknown as { remember: (words: string) => void };
      new MutationObserver(() => {
        remember(status.textContent);
      }).observe(status, { childList: true });
    });
    await tryAgain(page).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(said.join("")).toBe("Looking…");
  });

  test("a form they were filling in is still there, and can be sent", async ({ page, context }) => {
    await newParent(page);
    await fillInChild(page, "Aina");
    await context.setOffline(true);
    await save(page);
    await expect(page.getByRole("alert")).toHaveText(
      "We can't reach Learnosaur. Check your internet and try again.",
    );
    // These can be the first bold words on the screen, and now it's too late to get the font.
    expect(await page.evaluate(() => document.fonts.check("700 17px Andika"))).toBe(true);
    await expect(page.getByLabel("Nickname")).toHaveValue("Aina");
    await context.setOffline(false);
    await save(page);
    await expect(page.getByRole("status")).toContainText("Aina's nest is ready.");
  });
});

test.describe("what's stored on the device", () => {
  const STORED = [
    "/icons/favicon.png",
    "/offline/dinosaur.svg",
    "/offline/heading.woff2",
    "/offline/hills.svg",
    "/offline/page.css",
    "/offline/page.html",
    "/offline/page.js",
    "/offline/reading.woff2",
  ];

  /** Everything a page can keep, except cookies: addresses, and all the text. */
  const lookInStores = (page: Page) =>
    page.evaluate(async () => {
      const stores = await Promise.all((await caches.keys()).map((name) => caches.open(name)));
      const files = (await Promise.all(stores.map((store) => store.keys()))).flat();
      const replies = await Promise.all(files.map((file) => caches.match(file)));
      const texts = await Promise.all(replies.map(async (reply) => reply?.text()));
      return {
        files: files.map(({ url }) => new URL(url).pathname).sort(),
        text: [
          ...texts,
          JSON.stringify([localStorage, sessionStorage].map((it) => Object.entries(it))),
        ].join("\n"),
        databases: (await indexedDB.databases()).length,
      };
    });

  test("nothing about a family, even after going offline", async ({ page, context }) => {
    await page.goto("/");
    await waitUntilStored(page);
    const { email } = await newParent(page);
    await fillInChild(page, "Zulaikha");
    await save(page);
    await expect(page.getByRole("status")).toContainText("ready");
    await page.reload();
    await expect(page.getByRole("button", { name: "Zulaikha Year 3" })).toBeVisible();
    await reloadOffline(page, context);

    const { files, text, databases } = await lookInStores(page);
    expect(files).toEqual(STORED);
    expect(databases).toBe(0);
    for (const secret of [email, "Zulaikha", "1234", "stego"]) expect(text).not.toContain(secret);

    await context.setOffline(false);
    await expect(page.getByRole("button", { name: "Zulaikha Year 3" })).toBeVisible();
    const kept = await page.evaluate(async () => {
      const own = { cache: "only-if-cached", mode: "same-origin" } as const;
      const replies = await Promise.allSettled(
        ["/api/me", "/api/children"].map((path) => fetch(path, own)),
      );
      return replies.filter((reply) => reply.status === "fulfilled" && reply.value.ok).length;
    });
    expect(kept, "replies kept by the browser itself").toBe(0);
  });

  test("the app and its data always come from the network", async ({ page }) => {
    await page.goto("/sign-in");
    await waitUntilStored(page);
    const stored: string[] = [];
    page.on("response", (reply) => {
      const isPage = reply.request().isNavigationRequest();
      if (reply.fromServiceWorker() && !isPage) stored.push(new URL(reply.url()).pathname);
    });
    await page.reload();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(stored.filter((path) => !STORED.includes(path))).toEqual([]);
  });

  test("a new version takes over from the old one, and tidies up", async ({ page, context }) => {
    await context.route("/sw.js", async (route) => {
      const now = await route.fetch();
      const body = (await now.text()).replace(/VERSION = "\w+"/, 'VERSION = "old"');
      await route.fulfill({ response: now, body });
    });
    await page.goto("/sign-in");
    await waitUntilStored(page);
    const names = () => page.evaluate(() => caches.keys());
    expect(await names()).toEqual(["offline-old"]);
    await page.evaluate(async () => {
      const store = await caches.open("offline-old");
      const headers = { "Content-Type": "text/html" };
      await store.put("/offline/page.html", new Response("<h1>The old page</h1>", { headers }));
    });

    await context.unroute("/sw.js");
    await page.reload();
    await expect.poll(names).not.toContain("offline-old");
    expect(await names()).toHaveLength(1);
    await reloadOffline(page, context);
    await expect(page.getByText("The old page")).toHaveCount(0);
  });
});
