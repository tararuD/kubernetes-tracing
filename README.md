# Kubernetes Tracing

Follow one click from the browser to the SQL query, across every pod it goes through. When a page is slow, you can see which part took the time.

School project from my MSc at Epitech (2026). Our team of four ran a web app on a Kubernetes cluster on AWS, and I did the tracing. This repository has my part, with a small demo app so it can run on one computer.

## How it works

![Path of a click and of its trace](docs/architecture.png)

1. The browser starts a trace and sends its ID with each call to the API.
2. Traefik, the backend and the SQL queries add their step to the same trace.
3. The OpenTelemetry Collector receives every step, adds the name of the pod, and saves it in Tempo.
4. Grafana shows the whole trace on one page.

A trace of the demo app looks like this:

```
frontend   HTTP POST
└─ traefik
   └─ backend   POST /api/notes
      └─ pg.query:INSERT   INSERT INTO notes (text) VALUES ($1) ...
```

The code of the backend knows nothing about tracing. The OpenTelemetry operator adds it when the pod starts, because of one line in [app.yaml](app/app.yaml):

```yaml
instrumentation.opentelemetry.io/inject-nodejs: nodejs
```

## Run it

You need Docker, [kind](https://kind.sigs.k8s.io), kubectl and Helm.

```bash
./install.sh
```

The script creates a local cluster, installs the tools, then builds and starts the demo app. It prints the Grafana password at the end.

1. Open http://app.localhost:9080 and add a note.
2. Open http://grafana.localhost:9080, go to **Explore** and choose **Search**.
3. Pick the service `frontend` and open a trace.

To delete everything:

```bash
kind delete cluster --name tracing
```

## Problems I had to solve

- **No trace from the backend.** The Node.js agent sends its data over HTTP, but port 4317 of the collector only speaks gRPC. One variable in [instrumentation.yaml](tracing/instrumentation.yaml) fixes it.
- **The backend started without tracing.** The operator can only change a pod when it starts, so it must be ready before the app. The order in `install.sh` matters for this reason.
- **Some browsers block tracing scripts.** When the script comes from another website, it looks like a tracker. So it is built with the app and served from the same address.
- **Traces lost after a restart.** Tempo kept them inside the pod. They are now on a volume.
- **Too much data.** Here every trace is kept. On the real cluster we kept 1 out of 10.

## Good to know

- On AWS, ArgoCD installed everything from Git. The script replaces it here to keep things simple.
- The metrics, the logs, the login and the cluster itself were made by the rest of the team, so they are not here.
- The path from the browser to the SQL query was tested on one computer with the demo app and a simple collector. The settings of the tools come from the real cluster, but `install.sh` itself was not run on a new one.

## Files

```
install.sh     create the cluster and install everything
kind.yaml      the local cluster
tracing/       settings of each tool
app/           the demo app: page, backend, database
```
