import http.client
import sys
import threading

sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")

HOST = "127.0.0.1"
PORT = 8081
message_endpoint = None
endpoint_ready = threading.Event()

def listen_sse():
    global message_endpoint
    conn = http.client.HTTPConnection(HOST, PORT)
    conn.request("GET", "/sse", headers={"Accept": "text/event-stream"})
    resp = conn.getresponse()
    event_type = ""
    data_lines = []

    while True:
        raw = resp.readline()
        if not raw:
            break
        line = raw.decode("utf-8").rstrip("\r\n")
        if line.startswith("event:"):
            event_type = line[6:].strip()
        elif line.startswith("data:"):
            data_lines.append(line[5:].strip())
        elif line == "":
            payload = "\n".join(data_lines)
            if event_type == "endpoint" and payload:
                message_endpoint = payload
                endpoint_ready.set()
            elif payload:
                sys.stdout.write(payload + "\n")
                sys.stdout.flush()
            event_type = ""
            data_lines = []

threading.Thread(target=listen_sse, daemon=True).start()

for line in sys.stdin:
    body = line.strip()
    if not body:
        continue
    if not endpoint_ready.wait(timeout=10):
        sys.exit(1)
    post_conn = http.client.HTTPConnection(HOST, PORT, timeout=15)
    post_conn.request(
        "POST",
        message_endpoint,
        body=body.encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    post_resp = post_conn.getresponse()
    post_resp.read()
    post_conn.close()