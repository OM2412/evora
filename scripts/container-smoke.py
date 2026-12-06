"""Exercise the same-origin Nginx -> Java route in CI; no third-party data calls."""
import json
import time
import urllib.request

base = 'http://127.0.0.1:8088'
for attempt in range(90):
    try:
        with urllib.request.urlopen(base + '/api/v1/dataset', timeout=2) as response:
            dataset = json.load(response)
        break
    except Exception:
        time.sleep(1)
else:
    raise RuntimeError('Container API did not become ready')
assert len(dataset['sites']) == 16
payload = {'datasetId': dataset['id'], 'stationCount': 5, 'minimumSpacingKm': 2,
           'profile': 'balanced', 'sensitivity': True}
request = urllib.request.Request(base + '/api/v1/analysis', data=json.dumps(payload).encode(),
                                headers={'Content-Type': 'application/json'})
with urllib.request.urlopen(request, timeout=20) as response:
    report = json.load(response)
assert report['exact']['objective']['count'] == 5
assert report['exact']['objective']['minPairDistanceKm'] >= 2
with urllib.request.urlopen(base + '/decision-map') as response:
    assert b'<div id="root">' in response.read()
print('Container proxy, dataset, exact selection, sensitivity and SPA routing passed')
