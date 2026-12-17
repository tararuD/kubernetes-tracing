#!/usr/bin/env bash
# Create a local cluster with the tracing tools and the demo app.
set -euo pipefail
cd "$(dirname "$0")"

GRAFANA=https://grafana.github.io/helm-charts
OTEL=https://open-telemetry.github.io/opentelemetry-helm-charts

# install <name> <namespace> <chart repository> <version> [more options]
install() {
  helm upgrade --install "$1" "$1" --namespace "$2" --create-namespace \
    --repo "$3" --version "$4" --wait --timeout 10m "${@:5}"
}

if ! kind get clusters | grep -qx tracing; then
  kind create cluster --config kind.yaml
fi
kubectl config use-context kind-tracing

install cert-manager cert-manager https://charts.jetstack.io v1.14.3 --set installCRDs=true
install tempo observability "$GRAFANA" 1.24.4 -f tracing/tempo.yaml
install opentelemetry-collector observability "$OTEL" 0.158.0 -f tracing/collector.yaml
install traefik traefik https://traefik.github.io/charts 34.2.0 -f tracing/traefik.yaml
install grafana observability "$GRAFANA" 10.5.14 -f tracing/grafana.yaml

# The operator must be ready before the app, or the backend starts without tracing
install opentelemetry-operator opentelemetry-operator-system "$OTEL" 0.114.1 -f tracing/operator.yaml

kubectl create namespace demo --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f tracing/instrumentation.yaml

if ! kubectl -n demo get secret database >/dev/null 2>&1; then
  kubectl -n demo create secret generic database --from-literal=password="$(openssl rand -hex 16)"
fi

for part in backend frontend; do
  docker build -t "demo-$part:1.0" "app/$part"
  kind load docker-image "demo-$part:1.0" --name tracing
done
kubectl apply -f app/app.yaml
kubectl -n demo rollout status deployment/database
kubectl -n demo rollout status deployment/backend
kubectl -n demo rollout status deployment/frontend

echo "App:     http://app.localhost:9080"
echo "Grafana: http://grafana.localhost:9080 (user admin)"
echo "Password: $(kubectl -n observability get secret grafana -o jsonpath='{.data.admin-password}' | base64 -d)"
