"""Smoke tests against a running build. Screenshots stay private."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765"
out = Path(".private")
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in (1366, 390, 768):
        page = browser.new_page(viewport={"width":width,"height":900}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e:errors.append(str(e)))
        page.set_default_timeout(12000)
        page.goto(base,wait_until="networkidle")
        page.screenshot(path=out/f"screen-{width}.png")
        expect(page.locator(".metric").first).to_contain_text("10,000")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("button",name="Plan budget",exact=True).click()
        page.locator("input").first.fill("1250.25")
        page.locator(".controls input").last.fill("3")
        page.get_by_text("Update plan",exact=True).click()
        expect(page.locator(".metric").first).to_contain_text("1,250.25 unallocated")
        page.get_by_role("button",name="Reset").click()
        expect(page.locator(".metric").first).to_contain_text("10,000")
        page.get_by_role("tab",name="Forecasts").click()
        expect(page.locator(".workspace .forecast")).to_have_count(5)
        page.get_by_role("tab",name="Compare").click()
        page.get_by_label("Ad 2",exact=True).select_option(index=2)
        page.get_by_role("tab",name="Insights").click()
        expect(page.locator(".workspace .insights")).to_contain_text("Next experiment")
        page.get_by_role("tab",name="Assistant").click()
        page.get_by_text("Which ad is best?").click()
        expect(page.get_by_role("log")).to_contain_text("Studio edit")
        page.get_by_text("Evidence · Studio edit",exact=False).click()
        expect(page.locator("dialog")).to_contain_text("Spending cap")
        page.keyboard.press("Escape")
        page.get_by_text("What should I test?").click()
        expect(page.get_by_role("log")).to_contain_text("Prepared Gemini suggestion")
        page.get_by_text("What if $2,500 at 5%?").click()
        expect(page.get_by_role("log")).to_contain_text("Preview")
        expect(page.locator(".assistant>small").first).to_contain_text("$10,000")
        page.get_by_text("Apply to planner").click()
        expect(page.locator(".controls input").first).to_have_value("2500")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.get_by_role("tab",name="Overview").click()
        for key in ("orbit","stride"):
            page.get_by_label("Select client").select_option(key)
            expect(page.get_by_label("Select client")).to_have_value(key)
            expect(page.locator(".heading small")).to_contain_text("qualified trials" if key=="orbit" else "verified installs")
        page.locator("button.name").first.click()
        expect(page.locator("dialog")).to_contain_text("Spending cap")
        page.keyboard.press("Escape")
        page.get_by_text("Export report").click()
        with page.expect_download() as dl:
            page.get_by_text("Download CSV").click()
        assert "Stride Health" in dl.value.path().read_text()
        page.emulate_media(media="print")
        expect(page.locator(".printOnly")).to_be_visible()
        assert not errors,errors
        page.close()
        print(width,"passed")
    browser.close()
