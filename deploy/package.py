"""Build upload archives from an explicit source allowlist, without local secrets."""

from pathlib import Path
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "deployment"


def source_files(directory):
    return sorted(
        path
        for path in directory.rglob("*")
        if path.is_file() and "__pycache__" not in path.parts
    )


def package():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    backend = source_files(ROOT / "backend" / "app")
    backend += source_files(ROOT / "backend" / "migrations")
    backend += [
        ROOT / "backend" / name
        for name in ("Dockerfile", ".dockerignore", "requirements.txt", "alembic.ini")
    ]
    backend += [
        ROOT / "deploy" / "aws" / name
        for name in (
            "Caddyfile",
            "compose.yaml",
            "ec2.yaml",
            ".env.example",
            "README.md",
        )
    ]
    backend = [
        path
        for path in backend
        if path.suffix in (".py", ".mako", ".txt", ".ini", ".yaml", ".md", ".example")
        or path.name in ("Dockerfile", ".dockerignore", "Caddyfile")
    ]
    with tarfile.open(OUTPUT / "elevatebox-backend.tar.gz", "w:gz") as archive:
        for path in sorted(set(backend)):
            archive.add(path, arcname=path.relative_to(ROOT).as_posix())

    frontend_root = ROOT / "frontend"
    frontend = source_files(frontend_root / "app") + source_files(
        frontend_root / "public"
    )
    frontend += [
        frontend_root / name
        for name in (
            "package.json",
            "package-lock.json",
            "next.config.ts",
            "next-env.d.ts",
            "tsconfig.json",
            "eslint.config.mjs",
            "postcss.config.mjs",
            ".env.production.example",
            "Dockerfile",
            ".dockerignore",
        )
        if (frontend_root / name).is_file()
    ]
    with zipfile.ZipFile(
        OUTPUT / "elevatebox-frontend.zip", "w", compression=zipfile.ZIP_DEFLATED
    ) as archive:
        for path in sorted(set(frontend)):
            archive.write(path, path.relative_to(frontend_root).as_posix())
    print(
        "Created output/deployment/elevatebox-backend.tar.gz and elevatebox-frontend.zip"
    )


if __name__ == "__main__":
    package()
