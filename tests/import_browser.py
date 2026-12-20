"""Run the complete import pilot against a running dashboard with fictional records."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8766"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    for width in (1366,390):
        p = browser.new_page(viewport=dict(width=width,height=850), reduced_motion="reduce")
        p.set_default_timeout(15000)
        errors = []
        p.on("pageerror", lambda exc: errors.append(str(exc)))
        p.goto(url,wait_until="networkidle")
        launch = p.get_by_role("button",name="Import CSV")
        launch.click()
        with p.expect_download() as dl:
            p.get_by_text("Download CSV template").click()
        template = dl.value.path().read_bytes()
        assert template.startswith(b"week_end,ad")
        requests = []
        p.on("request",lambda r:requests.append((r.method,r.url,r.post_data)))
        picker = p.locator("input[type=file]")
        def choose(content):
            picker.set_input_files({"name":"trial.csv","mimeType":"text/csv","buffer":content})
        choose(template.replace(b"225.00",b"-2.5"))
        expect(p.get_by_role("alert")).to_contain_text("Record 2")
        choose(template)
        expect(p.locator(".preview")).to_contain_text("2 placements")
        p.get_by_label("Campaign name").fill("Pilot sample")
        assert p.locator("dialog").evaluate("e=>e.scrollWidth<=e.clientWidth")
        p.screenshot(path=f".private/import-{width}.png")
        p.get_by_role("button",name="Use campaign").click()
        expect(p.locator(".workspace")).to_contain_text("$1,200")
        expect(p.locator(".workspace")).to_contain_text("$800")
        expect(p.locator(".workspace .trend svg").first).to_be_visible()
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.get_by_role("tab",name="Budget planner").click()
        p.locator("input").last.fill("5")
        p.get_by_text("Update plan",exact=True).click()
        expect(p.locator(".workspace")).to_contain_text("$800 unallocated")
        p.get_by_role("tab",name="Forecasts").click()
        expect(p.locator(".workspace")).to_contain_text("four weeks")
        expect(p.locator(".workspace")).not_to_contain_text("demo observations")
        expect(p.locator(".workspace .validation")).to_contain_text("at least 5 weeks")
        p.get_by_role("tab",name="Compare").click()
        expect(p.locator(".workspace")).to_contain_text("7.5%")
        p.get_by_role("tab",name="Insights").click()
        expect(p.locator(".workspace")).not_to_contain_text("Gemini")
        p.get_by_text("Export report").click()
        with p.expect_download() as dl:
            p.get_by_role("button",name="Download CSV").click()
        report=dl.value.path().read_text()
        assert "Pilot sample" in report and "Fictional" not in report
        p.emulate_media(media="print")
        expect(p.locator(".printOnly")).to_contain_text("Pilot sample")
        expect(p.locator(".printOnly")).not_to_contain_text("Fictional")
        p.emulate_media(media="screen")
        p.get_by_role("button",name="Remove CSV").click()
        expect(p.locator("body")).not_to_contain_text("Pilot sample")
        assert not [r for r in requests if not (r[0]=="GET" and "/assets/" in r[1])],requests
        launch.click()
        choose(b"\n".join(template.splitlines()[:5]))
        p.get_by_label("Campaign name").fill("Solo placement")
        p.get_by_role("button",name="Use campaign").click()
        p.get_by_role("tab",name="Compare").click()
        expect(p.locator(".workspace")).to_contain_text("at least two placements")
        p.get_by_label("Select client").select_option("orbit")
        expect(p.locator(".heading small")).to_contain_text("qualified trials")
        expect(p.locator("body")).not_to_contain_text("Solo placement")
        launch.click()
        p.get_by_text("Try eight-week sample").click()
        p.get_by_role("button",name="Use campaign").click()
        expect(p.locator(".workspace .validation")).to_contain_text("8 / 8")
        expect(p.locator(".workspace .validation tbody tr").first).to_contain_text("$2.00")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors,errors
        p.close()
        print(width,"local-only import passed")
    browser.close()
