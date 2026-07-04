## 2024-03-24 - Database Roundtrip Optimization in Serverless Environments
**Learning:** In Cloudflare D1 and similar serverless SQL databases, sequential `db.prepare(...).first()` calls create a severe N+1 latency bottleneck because each statement requires a discrete HTTP request over the network.
**Action:** Always combine sequential, unrelated scalar queries into a single `db.batch()` request. For aggregate stats, use conditional aggregation (`SUM(CASE WHEN...)`) to gather multiple metrics in a single table scan inside that batch.
## 2024-07-24 - Admin Stats Concurrent DB Queries
**Learning:** Sequential, independent database queries inside Cloudflare D1 edge functions (like `db.prepare().first()`) can cause unnecessary N+1 network latency delays on dashboard routes.
**Action:** When multiple independent stats or metrics need to be fetched, group them into a single `Promise.all([db.prepare().first().catch(...)])` block to execute concurrently, ensuring to maintain individual `.catch` handlers so one failure doesn't crash the entire batch.
