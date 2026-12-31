"""Manage the two session jobs and their explicit savepoints."""
import json
from pathlib import Path
import subprocess
import sys
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / '.resume'
JOBS = {'Capture':'KitchenPulse | Capture', 'ProcessLedger':'KitchenPulse | Analytics'}


def flink(*args):
    return subprocess.check_output([ROOT / 'scripts/demo','exec','-T','jobmanager','flink',*args],
                                   text=True)


def main(action):
    STATE.mkdir(exist_ok=True)
    with urlopen('http://127.0.0.1:8081/jobs/overview',timeout=10) as response:
        jobs = json.load(response)['jobs']
    for cls, name in JOBS.items():
        marker = STATE / cls
        current = [j for j in jobs if j['name']==name and j['state'] not in
                   ('CANCELED','FAILED','FINISHED')]
        if len(current)>1:
            raise RuntimeError(f'Multiple active jobs for {name}')
        if action=='stop' and current:
            result = flink('stop','-p','file:///state/checkpoints/savepoints',current[0]['jid'])
            print(result)
            path = next(s for s in result.split() if s.startswith('file:/') and 'savepoint-' in s)
            marker.write_text(path)
        elif action=='start' and not current:
            restore = ['-s',marker.read_text().strip()] if marker.exists() else []
            print(flink('run','-d',*restore,'-c','np.kitchenpulse.'+cls,'/build/kitchenpulse-1.0.jar'))
            marker.unlink(missing_ok=True)


if __name__ == '__main__':
    main(sys.argv[1])
