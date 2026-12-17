import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { FetchInstrumentation } from "@opentelemetry/instrumentation-fetch";
import { Resource } from "@opentelemetry/resources";
import { BatchSpanProcessor, WebTracerProvider } from "@opentelemetry/sdk-trace-web";

const provider = new WebTracerProvider({
  resource: new Resource({ "service.name": "frontend" }),
});

// Send the traces to our own address, nginx passes them to the collector
const exporter = new OTLPTraceExporter({ url: `${window.location.origin}/otel/v1/traces` });
provider.addSpanProcessor(new BatchSpanProcessor(exporter));
provider.register();

// Trace the calls to our API only
registerInstrumentations({
  instrumentations: [
    new FetchInstrumentation({
      ignoreUrls: [/\/otel\//],
      propagateTraceHeaderCorsUrls: [/\/api\//],
      clearTimingResources: true,
    }),
  ],
});

// Send what is left when the user leaves the page
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") provider.forceFlush();
});
