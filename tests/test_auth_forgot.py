"""Shop accounts with Supabase: sign up, sign in, Forgot password and reset.

Supabase is replaced by a stand-in (page.route), so these tests send no real
email. They check that the app calls Supabase's auth API correctly and shows
the right screens and messages.
"""
import json

import pytest

FAKE = "https://fakeproject.supabase.co"


@pytest.fixture
def sb_page(browser, base_url):
    context = browser.new_context()
    context.add_init_script(f"window.KK_SUPABASE = {{url: '{FAKE}', anonKey: 'test-publishable-key'}};")
    calls = []
    users = {"owner@example.com": "correct-password-1"}

    def handle(route):
        req = route.request
        body = json.loads(req.post_data or "{}")
        path = req.url.split(".co", 1)[1]
        calls.append({"method": req.method, "path": path, "body": body, "auth": req.headers.get("authorization"), "apikey": req.headers.get("apikey")})
        user = {"id": "11111111-2222-3333-4444-555555555555", "email": body.get("email", "owner@example.com"),
                "user_metadata": {"shop": "Sharma Kirana", "owner": "Ravi Sharma"}}
        if path.startswith("/auth/v1/recover"):
            return route.fulfill(status=200, body="{}", content_type="application/json")
        if path.startswith("/auth/v1/token"):
            if users.get(body.get("email")) == body.get("password"):
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"access_token": "tok", "user": user}))
            return route.fulfill(status=400, content_type="application/json", body=json.dumps({"error_description": "Invalid login credentials"}))
        if path.startswith("/auth/v1/signup"):
            if body["email"] in users:
                return route.fulfill(status=422, content_type="application/json", body=json.dumps({"msg": "User already registered"}))
            users[body["email"]] = body["password"]
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"access_token": "tok", "user": user}))
        if path.startswith("/auth/v1/user") and req.method == "PUT":
            if req.headers.get("authorization") == "Bearer recovery-token-123":
                users["owner@example.com"] = body["password"]
                return route.fulfill(status=200, content_type="application/json", body=json.dumps(user))
            return route.fulfill(status=401, content_type="application/json", body=json.dumps({"msg": "invalid JWT"}))
        return route.fulfill(status=404, body="{}")

    context.route(f"{FAKE}/**", handle)
    page = context.new_page()
    page.calls, page.users = calls, users
    yield page
    context.close()


def sign_in(page, base_url, email, password):
    page.goto(base_url + "#shopkeeper-login")
    page.fill("form[data-form=auth] [name=email]", email)
    page.fill("form[data-form=auth] [name=password]", password)
    page.click("form[data-form=auth] button[type=submit]")
    page.wait_for_timeout(600)


def test_sign_in_page_has_forgot_password_link(sb_page, base_url):
    sb_page.goto(base_url)
    sb_page.click("text=Forgot password?")
    sb_page.wait_for_selector("text=Email me a reset link")
    assert sb_page.url.endswith("#forgot-password")


def test_forgot_password_sends_reset_email_request(sb_page, base_url):
    sb_page.goto(base_url + "#forgot-password")
    sb_page.fill("form[data-form=forgot] [name=email]", "Owner@Example.com")
    sb_page.click("form[data-form=forgot] button[type=submit]")
    sb_page.wait_for_selector(".notice")
    assert "we’ve emailed a link to reset the password" in sb_page.inner_text(".notice")
    call = next(c for c in sb_page.calls if c["path"].startswith("/auth/v1/recover"))
    assert call["body"] == {"email": "owner@example.com"}
    assert call["apikey"] == "test-publishable-key"
    assert "redirect_to=" + base_url.replace(":", "%3A").replace("/", "%2F") in call["path"]


def test_reset_link_sets_new_password_then_sign_in_works(sb_page, base_url):
    sb_page.goto(base_url + "#access_token=recovery-token-123&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery")
    sb_page.wait_for_selector("text=Set a new password")
    assert "access_token" not in sb_page.url  # the token is removed from the address bar
    sb_page.fill("form[data-form=new-password] [name=password]", "brand-new-pass-1")
    sb_page.fill("form[data-form=new-password] [name=confirm]", "brand-new-pass-1")
    sb_page.click("form[data-form=new-password] button[type=submit]")
    sb_page.wait_for_selector("text=Welcome back")
    assert "Password updated" in sb_page.inner_text("#toast")
    put = next(c for c in sb_page.calls if c["method"] == "PUT")
    assert put["auth"] == "Bearer recovery-token-123" and put["body"] == {"password": "brand-new-pass-1"}
    sign_in(sb_page, base_url, "owner@example.com", "brand-new-pass-1")
    sb_page.wait_for_selector("text=Namaste, Ravi")


def test_reset_passwords_must_match(sb_page, base_url):
    sb_page.goto(base_url + "#access_token=recovery-token-123&type=recovery")
    sb_page.wait_for_selector("text=Set a new password")
    sb_page.fill("form[data-form=new-password] [name=password]", "brand-new-pass-1")
    sb_page.fill("form[data-form=new-password] [name=confirm]", "brand-new-pass-2")
    sb_page.click("form[data-form=new-password] button[type=submit]")
    sb_page.wait_for_timeout(300)
    assert "don’t match" in sb_page.inner_text("form[data-form=new-password] .form-error")


def test_expired_reset_link_offers_a_new_one(sb_page, base_url):
    sb_page.goto(base_url + "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired")
    sb_page.wait_for_selector("text=Reset link not valid")
    assert "invalid or has expired" in sb_page.inner_text("main")
    sb_page.click("text=Request a new link")
    sb_page.wait_for_selector("text=Email me a reset link")


def test_wrong_password_message(sb_page, base_url):
    sign_in(sb_page, base_url, "owner@example.com", "wrong-password")
    assert "Email or password is incorrect." in sb_page.inner_text("form[data-form=auth] .form-error")


def test_sign_up_then_ledger_opens(sb_page, base_url):
    sb_page.goto(base_url)
    sb_page.click("text=Create a shop account")
    f = "form[data-form=auth]"
    sb_page.fill(f"{f} [name=name]", "Sharma Kirana")
    sb_page.fill(f"{f} [name=owner]", "Ravi Sharma")
    sb_page.fill(f"{f} [name=email]", "new@example.com")
    sb_page.fill(f"{f} [name=password]", "long-enough-pass")
    sb_page.click(f"{f} button[type=submit]")
    sb_page.wait_for_selector("text=Namaste, Ravi")
    assert not [c for c in sb_page.calls if c["path"].startswith("/auth/v1/signup") and "password" not in c["body"]]


def test_without_supabase_forgot_explains_not_set_up(browser, base_url):
    context = browser.new_context()
    page = context.new_page()
    page.goto(base_url + "#forgot-password")
    page.fill("form[data-form=forgot] [name=email]", "owner@example.com")
    page.click("form[data-form=forgot] button[type=submit]")
    page.wait_for_timeout(300)
    assert "isn’t set up" in page.inner_text("form[data-form=forgot] .form-error")
    context.close()
