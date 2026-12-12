#!/usr/bin/env python3
import json
import playwright
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("artifacts/skills-audit/webapp-testing")
out.mkdir(parents=True, exist_ok=True)
html = out / "fixture.html"
html.write_text("""<!doctype html>
<html lang='en'><meta charset='utf-8'><title>Playwright skill probe</title>
<label for='student'>Student name</label><input id='student' name='student' autocomplete='name'>
<button id='advance' type='button'>Advance</button><output id='result' aria-live='polite'>0</output>
<form id='proposal'><label for='proposal-title'>Proposal title</label>
<input id='proposal-title' name='title' required><button type='submit'>Submit proposal</button></form>
<p id='status' aria-live='polite'>Waiting</p>
<script>
let n=0; document.querySelector('#advance').addEventListener('click',()=>{n++;document.querySelector('#result').textContent=String(n)});
document.querySelector('#proposal').addEventListener('submit',e=>{e.preventDefault();document.querySelector('#status').textContent='Submitted: '+document.querySelector('#proposal-title').value});
</script></html>""", encoding="utf-8")
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(html.resolve().as_uri(), wait_until="load")
    page.get_by_label("Student name").fill("Demo student")
    page.get_by_role("button", name="Advance").click()
    page.get_by_role("button", name="Advance").click()
    assert page.locator("#result").inner_text() == "2"
    page.get_by_label("Proposal title").fill("Student reading corner")
    page.get_by_role("button", name="Submit proposal").click()
    assert page.locator("#status").inner_text() == "Submitted: Student reading corner"
    page.screenshot(path=str(out / "webapp-testing-probe.png"), full_page=True)
    assert not errors, errors
    browser.close()
result = {
    "skill": "webapp-testing",
    "status": "executed-and-passed",
    "runtime": "Python Playwright " + getattr(playwright, "__version__", "version-unavailable") + " with headless Chromium",
    "assertions": ["local page opened", "form labels resolved", "button interaction", "form fill and submit", "live result state", "no page exceptions"],
    "screenshot": str(out / "webapp-testing-probe.png"),
    "page_errors": errors
}
(out / "result.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
print(json.dumps(result, indent=2))
