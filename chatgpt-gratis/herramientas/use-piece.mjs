// Uses each JSX piece as a visitor would: one tap. Saves what it looks like afterwards and says what broke.
export async function usePieces(page, base) {
  const problems = [], { height } = page.viewportSize(), phone = page.viewportSize().width < 600;
  for (const piece of await page.locator("[data-pieza]").all()) {
    const name = await piece.getAttribute("data-pieza"), say = text => problems.push(`Pieza ${name}: ${text}`);
    await piece.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const cut = await piece.evaluate(root => [...root.querySelectorAll("svg [role=button], svg [tabindex='0']")].filter(zone => {
      const a = zone.getBoundingClientRect();
      let left = a.left, top = a.top, right = a.right, bottom = a.bottom;
      for (let box = zone.ownerSVGElement; box && root.contains(box); box = box.parentElement) {
        if (getComputedStyle(box).overflow === "visible") continue;
        const b = box.getBoundingClientRect();
        left = Math.max(left, b.left); top = Math.max(top, b.top); right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
      }
      return a.width * a.height > 0 && Math.max(0, right - left) * Math.max(0, bottom - top) < a.width * a.height * .9;
    }).length);
    if (cut) say("el dibujo sale cortado y " + cut + " zonas que se tocan no se ven enteras. Quita \"slice\" y dale al dibujo su proporción real.");
    const inDrawing = piece.locator("svg [role=button], svg [tabindex='0']"), buttons = piece.locator("button:enabled:not([aria-pressed=true]):not([aria-checked=true]), input[type=radio]:not(:checked)");
    const target = await inDrawing.count() ? inDrawing.last() : buttons.first();
    if (!await target.count()) { say("no tiene nada que se pueda tocar."); continue; }
    const before = await piece.innerHTML();
    await target.dispatchEvent("click");
    await page.waitForTimeout(900);
    if (await piece.innerHTML() === before) say("el primer toque no cambia nada.");
    if (phone && await inDrawing.count()) {
      // What was touched and the start of the answer must be on screen together.
      const control = await target.boundingBox(), answer = piece.locator("[aria-live], output, [role=status]").first();
      const box = await answer.count() ? await answer.boundingBox() : await piece.boundingBox();
      if (control && box && Math.max(control.y + control.height, box.y + Math.min(box.height, 80)) - Math.min(control.y, box.y) > height) say("en celular, lo que se toca y la respuesta no caben juntos en la pantalla.");
    }
    await piece.screenshot({ path: `${base}-pieza-${name}-usada.png` });
    // A drawing that changes with the choice is as good as its worst version, so each one gets its own picture.
    const drawing = piece.locator("svg").first();
    if (phone || !await drawing.count()) continue;
    for (const group of await piece.locator("[role=group], [role=radiogroup], fieldset").all()) {
      const choices = (await group.locator("button:enabled, label:has(input[type=radio])").all()).slice(0, 5), seen = new Set();
      for (const choice of choices) {
        if (!(await choice.innerText()).trim()) break;
        await choice.dispatchEvent("click");
        await page.waitForTimeout(700);
        const look = await drawing.innerHTML();
        if (seen.has(look)) break;
        seen.add(look);
        await drawing.screenshot({ path: `${base}-pieza-${name}-opcion${seen.size}.png` });
      }
      if (seen.size > 1) break;
    }
  }
  return problems;
}
