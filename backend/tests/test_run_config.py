import importlib
import sys


def load_run_module():
    sys.modules.pop("run", None)
    return importlib.import_module("run")


def test_build_uvicorn_config_defaults_to_no_reload(monkeypatch):
    monkeypatch.delenv("FINCAP_BACKEND_RELOAD", raising=False)
    monkeypatch.delenv("FINCAP_BACKEND_HOST", raising=False)
    monkeypatch.delenv("FINCAP_BACKEND_PORT", raising=False)

    run_module = load_run_module()
    config = run_module.build_uvicorn_config()

    assert config["host"] == "127.0.0.1"
    assert config["port"] == 8765
    assert config["reload"] is False


def test_build_uvicorn_config_supports_reload_flag(monkeypatch):
    monkeypatch.setenv("FINCAP_BACKEND_RELOAD", "1")

    run_module = load_run_module()
    config = run_module.build_uvicorn_config()

    assert config["reload"] is True
    assert config["app"] == "app:app"
