// Debug: report elements whose box reaches the bottom of the page (finds stray bars).
export default async function (page) {
  const r = await page.evaluate(() => {
    const H = document.documentElement.scrollHeight;
    return { H, vh: innerHeight, items: [...document.body.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.bottom + scrollY > H - 60 && b.height > 20 && b.width > 200; })
      .map((e) => `${e.tagName}.${e.className} ${JSON.stringify(e.getBoundingClientRect().toJSON())} pos=${getComputedStyle(e).position}`).slice(0, 12) };
  });
  console.log(JSON.stringify(r, null, 1));
}
