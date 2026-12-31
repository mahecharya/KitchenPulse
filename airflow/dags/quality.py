"""Daily post-close checks. Streaming continues independently of this DAG."""
from datetime import timedelta
import json
import os
import urllib.request
import pendulum
from airflow.sdk import dag, task


@dag(schedule='15 1 * * *', start_date=pendulum.datetime(2026, 1, 1, tz='Asia/Kathmandu'),
     catchup=False, max_active_runs=1, tags=['kitchenpulse'])
def kitchen_quality():
    @task(retries=2, retry_delay=timedelta(minutes=2))
    def check():
        with urllib.request.urlopen('http://jobmanager:8081/jobs/overview', timeout=10) as resp:
            jobs = json.load(resp)['jobs']
        if sorted(j['name'] for j in jobs if j['state']=='RUNNING') != ['KitchenPulse | Analytics','KitchenPulse | Capture']:
            raise ValueError('Check both Flink jobs')
        query = b"""SELECT count() AS tracked, countIf(balance<0) AS negative,
                    (SELECT count() FROM kitchen.ledger) AS movements,
                    (SELECT count() FROM kitchen.forecast) AS forecasts
                    FROM kitchen.stock FORMAT JSON"""
        request = urllib.request.Request('http://clickhouse:8123/', data=query,
            headers={'X-ClickHouse-User':'dashboard','X-ClickHouse-Key':os.environ['CH_READER_PASSWORD']})
        with urllib.request.urlopen(request, timeout=10) as resp:
            report = json.load(resp)['data'][0]
        if int(report['negative']) or not int(report['tracked']) or not int(report['movements']):
            raise ValueError(report)
        return report
    check()


kitchen_quality()
