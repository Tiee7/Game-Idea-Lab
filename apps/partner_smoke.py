"""Pair two independent Chromium pages through the in-memory room server."""
from contextlib import contextmanager
from pathlib import Path
import subprocess


@contextmanager
def local_room():
    script = Path(__file__).resolve().parents[1] / "tools" / "lan.mjs"
    with subprocess.Popen(["node", str(script), "0"], stdout=subprocess.PIPE, text=True) as srv:
        try:
            port = int(srv.stdout.readline().split()[-1])
            yield f"http://127.0.0.1:{port}/"
        finally:
            srv.terminate()
            srv.wait(timeout=5)


def pair(a,b):
    for p in [a,b]:
        p.click(".partner summary")
    a.click(".invite")
    a.wait_for_function("document.querySelector('.incoming').value.length === 10")
    b.fill(".incoming",a.input_value(".incoming"))
    b.click(".respond")
    for p in [a,b]:
        p.wait_for_selector('.partner[data-connected="true"]')
        assert not p.input_value(".incoming")


def disconnect(a,b):
    b.click(".disconnect")
    for p in [a,b]:
        p.wait_for_selector('.partner[data-connected="false"]')
        assert p.is_enabled(".invite")
