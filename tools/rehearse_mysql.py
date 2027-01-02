"""Run migrations, sample load and disaster recovery on a disposable loopback MySQL 8."""
import base64
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import secrets
import socket
import subprocess as sp
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
BIN = Path(sys.argv[1]).resolve()
os.chdir(ROOT)
if (ROOT / 'bootstrap/cache/config.php').exists():
    raise SystemExit('Clear the local configuration cache first.')


def rehearse(folder):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = str(sock.getsockname()[1])
    password = secrets.token_hex(24)
    init = folder / 'init.sql'
    init.write_text(f"ALTER USER 'root'@'localhost' IDENTIFIED BY '{password}';\n"
                    "CREATE DATABASE plld_trial CHARACTER SET utf8mb4;\n"
                    "CREATE DATABASE plld_restore CHARACTER SET utf8mb4;\n")
    env = dict(os.environ, APP_ENV='testing', APP_DEBUG='false', DB_CONNECTION='mysql',
               DB_URL='', DB_HOST='127.0.0.1', DB_PORT=port, DB_SOCKET='', DB_DATABASE='plld_trial',
               DB_USERNAME='root', DB_PASSWORD=password, MYSQL_PWD=password,
               APP_KEY='base64:'+base64.b64encode(os.urandom(32)).decode(),
               APP_CONFIG_CACHE=str(folder/'no-cache.php'), CACHE_STORE='array', SESSION_DRIVER='array',
               PLLD_BOOTSTRAP_PASSWORD=secrets.token_hex(16), PLLD_BACKUP_ENABLED='true',
               PLLD_MYSQLDUMP=str(BIN/'mysqldump.exe'), PLLD_BACKUP_DIRECTORY=str(folder/'backup'))
    base = [BIN/'mysqld.exe', '--no-defaults', '--basedir='+str(BIN.parent),
            '--datadir='+str(folder/'data'), '--skip-log-bin', '--mysqlx=OFF']
    sp.run([*base, '--initialize-insecure'], check=True)
    server = sp.Popen([*base, '--port='+port, '--bind-address=127.0.0.1', '--init-file='+init.as_posix()])
    options = ['--no-defaults', '--protocol=tcp', '-h127.0.0.1', '-P'+port, '-uroot']

    def query(sql, database='plld_trial'):
        return sp.check_output([BIN/'mysql.exe', *options, '-BN', database, '-e', sql], env=env)

    def artisan(*args):
        return sp.check_output(['php', 'artisan', *args], env=env, timeout=120)

    verified = False
    try:
        for _ in range(120):
            if server.poll() is not None:
                raise RuntimeError('Temporary server did not start')
            with socket.socket() as sock:
                if sock.connect_ex(('127.0.0.1', int(port))) == 0:
                    break
            time.sleep(.25)
        if Path(query('SELECT @@datadir').decode().strip().replace('\\\\', '\\')).resolve() != folder/'data':
            raise RuntimeError('Unexpected server')
        verified = True
        artisan('migrate', '--force')
        artisan('plld:admin', 'trial.admin')
        artisan('db:seed', '--class=SampleProjectSeeder', '--force')
        if b'plld:backup' not in artisan('schedule:list'):
            raise RuntimeError('Missing backup schedule')
        artisan('plld:backup')
        dump, = (folder/'backup').glob('*.sql')
        with dump.open('rb') as sql:
            sp.run([BIN/'mysql.exe', *options, 'plld_restore'], stdin=sql, env=env, check=True)
        tables = query('SHOW TABLES').decode().splitlines()
        if not tables or tables != query('SHOW TABLES', 'plld_restore').decode().splitlines():
            raise RuntimeError('Different table lists')
        for table in tables:
            check = 'CHECKSUM TABLE ' + table + ' EXTENDED'
            value = query(check).split()[-1]
            if value == b'NULL' or value != query(check, 'plld_restore').split()[-1]:
                raise RuntimeError('Data mismatch: '+table)
        print('Restored', len(tables), 'tables with matching checksums;', dump.stat().st_size, 'bytes')
        if '--load' in sys.argv:
            env['TRIAL_FOLDER'] = str(folder/'data')

            def measure(operation):
                return sp.check_output(['php', 'tests/Release/load.php', operation], env=env, timeout=120)

            measure('populate')
            print('300 jobs / 5000 workers, projectReport (ms):', int(measure('projectReport')))
            with ThreadPoolExecutor(max_workers=20) as pool:
                times = sorted(int(value) for value in pool.map(measure, ['home']*20))
            print('20 concurrent home calls (ms), median / p95 / max:', (times[9]+times[10])/2, times[18], times[19])
    finally:
        if server.poll() is None:
            if verified:
                sp.run([BIN/'mysqladmin.exe', *options, 'shutdown'], env=env, timeout=60)
            else:
                server.terminate()
            server.wait(timeout=45)


with tempfile.TemporaryDirectory(prefix='plld-trial-') as tmp:
    rehearse(Path(tmp).resolve())
