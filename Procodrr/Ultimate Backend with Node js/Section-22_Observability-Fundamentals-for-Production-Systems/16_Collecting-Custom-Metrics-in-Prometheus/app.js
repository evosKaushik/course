
import express from "express";
import fs from "fs";

import promClient from "@prometheus-io/client";

const app = express();
const PORT = 5000;


const httpRequestTotal = new promClient.Counter({
  name: 'http_request_total',
  help: 'test metric',
  labelNames: ["method", "path", "status_code"]
})

const httpReqInFlight = new promClient.Gauge({
  name: 'http_requests_in_flight',
  help: 'Total http requests in flight that are being processed currently',
  labelNames: ["method", "path"]
})



// Collect default Node.js metrics
promClient.collectDefaultMetrics();



app.use((req, res, next) => {
  if (req.path === "/metrics") return next();

  const { method, path } = req;

  httpReqInFlight.labels(method, path).inc()

  res.on("finish", () => {
    httpRequestTotal.labels(method, path, res.statusCode).inc();
    httpReqInFlight.labels(method, path).dec();
  })

  req.on("aborted", () => {
    httpReqInFlight.labels(method, path).dec();
  })
  req.on("close", () => {
    httpReqInFlight.labels(method, path).dec();
  })

  req.on("error", () => {
    httpReqInFlight.labels(method, path).dec();
  })

  next()
})


app.get("/", (req, res) => {
  res.json({
    message: "Welcome to the demo Express app 👋",
  });
});

app.get("/metrics", async (req, res) => {
  res.set("Content-Type", promClient.register.contentType);
  const metrics = await promClient.register.metrics();
  res.end(metrics);
});

app.get("/unstable", async (req, res) => {
  const delays = [500, 1000, 2000];
  const delay = delays[Math.floor(Math.random() * delays.length)];

  const shouldFail = Math.random() < 0.4;

  await new Promise((resolve) => setTimeout(resolve, delay));

  if (shouldFail) {
    const errorTypes = [
      { status: 500, message: "Internal Server Error" },
      { status: 503, message: "Service Unavailable" },
      { status: 504, message: "Gateway Timeout" },
      { status: 400, message: "Bad Request" },
    ];

    const error = errorTypes[Math.floor(Math.random() * errorTypes.length)];

    return res.status(error.status).json({
      error: error.message,
      delay,
      timestamp: new Date().toISOString(),
    });
  }

  res.json({
    message: "Unstable endpoint succeeded 🚀",
    delay,
    timestamp: new Date().toISOString(),
  });
});

app.get("/user-cpu", (req, res) => {
  const start = performance.now();

  while (performance.now() - start < 5000) {
    Math.sqrt(Math.random());
  }

  res.json({ ok: true });
});

app.get("/system-cpu", (req, res) => {
  for (let i = 0; i < 10; i++) {
    fs.readFileSync("./bigfile.dat");
  }

  res.json({
    message: "Heavy sync file IO done",
  });
});

let lastCpuUsage = process.cpuUsage();
let lastCpuUsageTime = process.hrtime.bigint();

app.get("/cpu-usage", (req, res) => {
  const currentCpuUsage = process.cpuUsage();
  const currentTime = process.hrtime.bigint();

  const cpuTime =
    (currentCpuUsage.user - lastCpuUsage.user) +
    (currentCpuUsage.system - lastCpuUsage.system);

  const elapsedTime =
    Number(currentTime - lastCpuUsageTime) / 1000;

  const cpuPercentage = (cpuTime / elapsedTime) * 100;

  lastCpuUsage = currentCpuUsage;
  lastCpuUsageTime = currentTime;

  res.json({
    user: currentCpuUsage.user / 1000,
    system: currentCpuUsage.system / 1000,
    total: (currentCpuUsage.user + currentCpuUsage.system) / 1000,
    cpuUsage: `${cpuPercentage.toFixed(2)}%`,
    uptime: process.uptime(),
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
