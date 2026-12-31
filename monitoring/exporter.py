"""Expose operational checks from ClickHouse and Flink. No shell or Docker access."""
import json
import os
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def fetch(url, query=None):
    req = urllib.request.Request(url)
    if query:
        req.add_header('X-ClickHouse-User','dashboard')
        req.add_header('X-ClickHouse-Key',os.environ['CH_READER_PASSWORD'])
        req.data = query.encode()
    with urllib.request.urlopen(req,timeout=4) as response:
        return json.load(response)


class Metrics(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/metrics':
            self.send_error(404)
            return
        try:
            jobs = fetch('http://jobmanager:8081/jobs/overview')['jobs']
            active = [job for job in jobs if job['state'] == 'RUNNING']
            lines = [f'kitchen_jobs_running {len(active)}']
            for job in active:
                result = fetch(f"http://jobmanager:8081/jobs/{job['jid']}/checkpoints")
                checkpoint = result['latest']['completed'] or {}
                stamp = checkpoint.get('latest_ack_timestamp',0)/1000
                lines.append(f'kitchen_checkpoint_seconds{{job_name={json.dumps(job["name"])}}} {stamp}')
            rows = fetch('http://clickhouse:8123/', 'SELECT name,low FROM kitchen.stock FORMAT JSON')['data']
            for row in rows:
                lines.append(f'kitchen_low_stock{{ingredient={json.dumps(row["name"],ensure_ascii=False)}}} {int(row["low"])}')
        except Exception as err:
            self.send_error(503, type(err).__name__)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
        self.end_headers()
        self.wfile.write(('\n'.join(lines)+'\n').encode())


ThreadingHTTPServer(('0.0.0.0',9101),Metrics).serve_forever()
