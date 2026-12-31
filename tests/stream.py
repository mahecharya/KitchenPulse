"""Read-only end-to-end checks for the local demo. Requires Python 3.10+."""
from decimal import Decimal
import json
from pathlib import Path
import subprocess
import time
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parents[1]
GRAFANA = 'http://127.0.0.1:3000'
FLINK = 'http://127.0.0.1:8081'


def api(url, body=None):
    request = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
                                     headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(request, timeout=12) as result:
            return json.load(result)
    except urllib.error.HTTPError as exc:
        raise RuntimeError(exc.read().decode()[:1200]) from exc


def query(engine, sql):
    args = ['-At', '-F', '\t', '-c'] if engine == 'pg' else ['-q']
    return subprocess.check_output([ROOT / 'scripts' / engine, *args, sql], text=True).splitlines()


def check():
    jobs = api(FLINK + '/jobs/overview')['jobs']
    running = [j for j in jobs if j['state'] == 'RUNNING']
    assert sorted(j['name'] for j in running) == ['KitchenPulse | Analytics','KitchenPulse | Capture']
    for job in running:
        stats = api(FLINK + '/jobs/' + job['jid'] + '/checkpoints')['counts']
        assert stats['completed'] > 0, stats
    assert query('pg', "SELECT active FROM pg_replication_slots WHERE slot_name='pulse_movements'") == ['t']
    expected = query('pg', 'SELECT movement_id,ingredient_id,quantity_delta FROM inventory_movements ORDER BY 1')
    observed = query('ch', 'SELECT movement_id,ingredient_id,delta FROM kitchen.ledger ORDER BY 1')
    def events(rows):
        return [(int(i),int(k),Decimal(d)) for i,k,d in (row.split() for row in rows)]
    assert expected and events(expected) == events(observed), (len(expected),len(observed))
    for engine, sql in [('pg','SELECT ingredient_id,on_hand FROM inventory_balances'),
                        ('ch','SELECT ingredient_id,balance FROM kitchen.stock')]:
        values = {int(k):Decimal(v) for k,v in (row.split() for row in query(engine,sql))}
        if engine == 'pg':
            balances = values
        else:
            assert values and balances == values
    # Compare the forecast against the original sale movements using the same local dates.
    daily = query('pg', """SELECT ingredient_id, -sum(quantity_delta)/7
        FROM inventory_movements WHERE order_item_id IS NOT NULL
        AND (occurred_at AT TIME ZONE 'Asia/Kathmandu')::date BETWEEN
            (now() AT TIME ZONE 'Asia/Kathmandu')::date-7 AND (now() AT TIME ZONE 'Asia/Kathmandu')::date-1
        GROUP BY ingredient_id ORDER BY 1""")
    forecast = query('ch','SELECT ingredient_id,daily_demand FROM kitchen.forecast ORDER BY 1')
    assert len(daily) == len(forecast)
    for expected_day, forecast_day in zip(daily,forecast):
        k1, q1 = expected_day.split()
        k2, q2 = forecast_day.split()
        assert k1 == k2 and abs(Decimal(q1)-Decimal(q2)) <= Decimal('0.005')
    health = api('http://127.0.0.1:9090/api/v1/query?query=kitchen_jobs_running')
    assert health['data']['result'] and health['data']['result'][0]['value'][1] == '2'
    panels = api(GRAFANA + '/api/dashboards/uid/pulse')['dashboard']['panels']
    for panel in panels:
        response = api(GRAFANA + '/api/ds/query', dict(queries=panel['targets'],
                       **{'from':str(int(time.time()-8*86400)*1000),'to':str(int(time.time()*1000))}))
        result = response['results']['A']
        assert not result.get('error'), (panel['title'], result)
        if panel['id'] == 1:
            assert result['frames'][0]['data']['values'][0] == [len(values)]
    print(f"Verified {len(observed)} movements, {len(values)} balances, both jobs and {len(panels)} panels.")


if __name__ == '__main__':
    check()
