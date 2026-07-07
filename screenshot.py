from playwright.sync_api import sync_playwright

def verify_frontend():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        # Emulate mobile viewport to see mobile menu toggles
        context = browser.new_context(viewport={'width': 375, 'height': 667}, record_video_dir=".")
        page = context.new_page()

        print("Navigating to local dev server...")
        page.goto("http://localhost:3001")
        page.wait_for_load_state("domcontentloaded")

        print("Opening Mobile Navigation Menu...")
        menu_btn = page.locator('button[aria-label="Toggle Navigation Menu"]')
        menu_btn.click()
        page.wait_for_timeout(1000)

        print("Opening Support Widget...")
        support_btn = page.locator('button[aria-label="Open Support Terminal"]')
        support_btn.click()
        page.wait_for_timeout(1000)

        print("Closing Support Widget...")
        close_support_btn = page.locator('button[aria-label="Close Support Terminal"]')
        close_support_btn.click()
        page.wait_for_timeout(1000)

        print("Taking screenshot...")
        page.screenshot(path="screenshot.png")

        context.close()
        browser.close()
        print("Done!")

if __name__ == "__main__":
    verify_frontend()
