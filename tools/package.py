"""Build an iNET archive from the Laravel source tree and a production-only vendor."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
OUTPUT = ROOT / 'release' / json.loads(Path('package.json').read_text(encoding='utf8'))['version']
OUTPUT.mkdir(parents=True, exist_ok=True)
ZIP = OUTPUT / 'PLLD-BC-Laravel-iNET.zip'
if ZIP.exists():
    raise SystemExit(f'Đã có {ZIP}. Chuyển bản này sang nơi lưu trữ trước khi đóng gói lại.')


def prepare(dest):
    for name in ['artisan', 'composer.json', 'composer.lock', 'bootstrap/app.php',
                 'bootstrap/providers.php', 'bootstrap/cache/.gitignore', 'THIET_KE_DKLD.md']:
        (dest / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(name, dest / name)
    for f in Path('storage').rglob('.gitignore'):
        (dest / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(f, dest / f)
    for d in ['app', 'config', 'lang', 'routes', 'database/migrations', 'resources/views']:
        shutil.copytree(d, dest / d)
    for name in ['.htaccess', 'index.php', 'favicon.ico', 'logo.png', 'robots.txt']:
        (dest / 'public').mkdir(exist_ok=True)
        shutil.copyfile(Path('public') / name, dest / 'public' / name)
    for d in ['build', 'css/filament', 'fonts/filament', 'js/filament', 'vendor/livewire']:
        shutil.copytree(Path('public') / d, dest / 'public' / d, ignore=shutil.ignore_patterns('*.map'))
    env = Path('.env.example').read_text(encoding='utf8')
    replacements = {
        'APP_ENV': 'production', 'APP_URL': 'https://example.com', 'APP_DEBUG': 'false',
        'LOG_LEVEL': 'warning', 'DB_USERNAME': '', 'DB_PASSWORD': '', 'APP_KEY': '',
        'SESSION_DRIVER': 'database\nSESSION_SECURE_COOKIE=true',
    }
    lines = []
    for line in env.splitlines():
        key = line.split('=', 1)[0]
        lines.append(f'{key}={replacements[key]}' if key in replacements else line)
    (dest / '.env.example').write_text('\n'.join(lines) + '\n', encoding='utf8', newline='\n')
    subprocess.run([shutil.which('composer') or 'composer', 'install', '--no-dev', '--prefer-dist',
                    '--no-scripts', '--no-interaction', '--optimize-autoloader'], cwd=dest, check=True)


def package(dest, archive):
    if json.loads((dest / 'vendor/composer/installed.json').read_text(encoding='utf8'))['dev']:
        raise ValueError('Thư viện dành cho phát triển còn trong thư mục triển khai.')
    index = (dest / 'public/index.php').read_text(encoding='utf8')
    fixed = index.replace("__DIR__.'/../", "__DIR__.'/../plld/").replace(
        '$app->handleRequest', '$app->usePublicPath(__DIR__);\n$app->handleRequest')
    with ZipFile(archive, 'x', compression=ZIP_DEFLATED, compresslevel=4) as bundle:
        bundle.write('README.md', 'README.md')
        bundle.writestr('setup/index-public_html.php', fixed)
        for folder, _, names in os.walk(dest):
            for name in names:
                path = Path(folder) / name
                rel = path.relative_to(dest).as_posix()
                if rel.startswith(('storage/', 'bootstrap/cache/')) and name != '.gitignore':
                    continue
                if rel.startswith('database/seeders/') or name in ('.env', 'auth.json', 'hot') or rel.endswith(('.log', '.sqlite', '.sql')):
                    raise ValueError(rel)
                bundle.write(path, 'plld/' + rel)
    with ZipFile(archive) as bundle:
        for name in ['vendor/autoload.php', 'public/index.php', 'public/.htaccess', 'public/build/manifest.json',
                     'public/vendor/livewire/manifest.json', 'bootstrap/cache/.gitignore', 'artisan', '.env.example']:
            bundle.getinfo('plld/' + name)
        bad = bundle.testzip()
        if bad:
            raise ValueError(bad)


if __name__ == '__main__':
    subprocess.run([shutil.which('npm') or 'npm', 'run', 'build:web'], check=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        dest = Path(tmp) / 'plld'
        prepare(dest)
        archive = dest.parent / ZIP.name
        package(dest, archive)
        archive.rename(ZIP)
    print(ZIP)
