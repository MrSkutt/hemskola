"""Matteverktyget (/matteverktyg): sidan, navigeringen och att skripten håller sig till reglerna. Själva räknekärnan testas i
tests/js/mathcore.test.js och perfekta tal i tests/js/perfekta.test.js, som körs härifrån när Node finns."""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from .conftest import login
from .test_features import _make_student

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "app" / "static"
TEMPLATE = ROOT / "app" / "templates" / "matteverktyg.html"


@pytest.mark.skipif(shutil.which("node") is None, reason="Node finns inte här")
def test_math_core_javascript_tests_pass():
    r = subprocess.run(["node", str(ROOT / "tests" / "js" / "mathcore.test.js")], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "alla gröna" in r.stdout


@pytest.mark.skipif(shutil.which("node") is None, reason="Node finns inte här")
def test_perfect_number_javascript_tests_pass():
    r = subprocess.run(["node", str(ROOT / "tests" / "js" / "perfekta.test.js")], capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "alla gröna" in r.stdout


def test_page_needs_login(client):
    r = client.get("/matteverktyg")
    assert r.status_code == 303 and r.headers["location"] == "/login"


def test_students_and_admin_get_the_page_and_a_link_to_it(client):
    _make_student(client)
    login(client, "mia", "hemligt1")
    page = client.get("/matteverktyg")
    assert page.status_code == 200
    for needle in ("Matteverktyg", 'id="tab-rakna"', 'id="tab-grafer"', 'id="tab-formler"', 'id="tab-perfekta"', 'id="graph"', 'id="pf-known"',
                   "/static/mathcore.js?v=", "/static/perfekta.js?v=", "/static/matteverktyg.js?v=", "/static/matteverktyg.css?v="):
        assert needle in page.text, needle
    assert re.search(r'<a href="/matteverktyg" class=active>Matteverktyg</a>', page.text)
    assert "class=active>Övningar" not in page.text                      # fliken Övningar lyser inte på den här sidan
    assert '<a href="/matteverktyg" >Matteverktyg</a>' in client.get("/home").text
    client.post("/logout")
    login(client, "admin", "adminpass1")
    assert client.get("/matteverktyg").status_code == 200
    assert 'href="/matteverktyg"' in client.get("/admin").text


def test_scripts_and_styles_are_served(client):
    for name, kind in (("mathcore.js", "javascript"), ("perfekta.js", "javascript"), ("matteverktyg.js", "javascript"), ("matteverktyg.css", "css")):
        r = client.get("/static/" + name)
        assert r.status_code == 200 and kind in r.headers["content-type"], name
        assert len(r.content) > 1000


def test_every_element_the_script_looks_up_exists_in_the_page():
    html = TEMPLATE.read_text(encoding="utf-8")
    present = set(re.findall(r'\bid="([\w-]+)"', html))
    js = (STATIC / "matteverktyg.js").read_text(encoding="utf-8")
    wanted = set(re.findall(r"\$\('#([\w-]+)'", js)) | set(re.findall(r"getElementById\('([\w-]+)'\)", js))
    wanted = {w for w in wanted if not w.endswith("-")}                                              # '#tab-' + namn byggs ihop
    wanted |= {f"{p}-{t}" for p in ("tab", "tabbtn") for t in ("rakna", "grafer", "formler", "perfekta")}
    made_by_the_script = {"formula-out"}                                                          # byggs när ett formelkort ritas
    assert wanted - present - made_by_the_script == set()
    # och varje attributval som skriptet letar efter (data-*) finns i sidan
    for attr in set(re.findall(r"\[(data-[\w-]+)\]", js)) - {"data-field"}:                   # data-field sätts av skriptet
        assert attr in html, attr


def test_scripts_do_not_use_eval_or_build_html_from_text():
    """Uttryck tolkas av en egen parser och text från användaren sätts bara med textContent."""
    for name in ("mathcore.js", "perfekta.js", "matteverktyg.js"):
        code = (STATIC / name).read_text(encoding="utf-8")
        for bad in ("eval(", "new Function", "innerHTML", "outerHTML", "insertAdjacentHTML", "document.write"):
            assert bad not in code, f"{name} använder {bad}"


def test_page_makes_no_requests_to_other_sites():
    """Allt ska fungera på ett hemnät utan internet: inga externa skript, typsnitt eller bibliotek."""
    for name in ("mathcore.js", "perfekta.js", "matteverktyg.js", "matteverktyg.css"):
        text = (STATIC / name).read_text(encoding="utf-8").replace("http://www.w3.org/2000/svg", "")
        assert not re.search(r"https?://", text), name
    assert not re.search(r'(?:src|href)="https?://', TEMPLATE.read_text(encoding="utf-8"))


def test_the_old_cached_page_cannot_get_stuck_on_old_scripts():
    """Skripten hämtas med ?v=<signatur>, som ändras när koden ändras (se app/version.py)."""
    html = TEMPLATE.read_text(encoding="utf-8")
    assert html.count("?v={{ version.signature }}") == 4


def test_perfect_numbers_tab_matches_the_script():
    """Fliken Perfekta tal finns både i sidan och i skriptets lista över flikar, och skriptet laddas före matteverktyg.js."""
    html = TEMPLATE.read_text(encoding="utf-8")
    js = (STATIC / "matteverktyg.js").read_text(encoding="utf-8")
    assert 'data-tab="perfekta"' in html and "'perfekta'" in js
    assert html.index("/static/perfekta.js") < html.index("/static/matteverktyg.js")


def test_facts_page_explains_perfect_numbers(client):
    _make_student(client)
    login(client, "mia", "hemligt1")
    page = client.get("/fakta/matte")
    assert page.status_code == 200
    for needle in ("Perfekta tal", "Mersenneprimtal", "1 + 2 + 4 + 7 + 14 = 28", "udda"):
        assert needle in page.text, needle
