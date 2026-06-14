## 2024-03-24 - Database Roundtrip Optimization in Serverless Environments
**Learning:** In Cloudflare D1 and similar serverless SQL databases, sequential `db.prepare(...).first()` calls create a severe N+1 latency bottleneck because each statement requires a discrete HTTP request over the network.
**Action:** Always combine sequential, unrelated scalar queries into a single `db.batch()` request. For aggregate stats, use conditional aggregation (`SUM(CASE WHEN...)`) to gather multiple metrics in a single table scan inside that batch.
## $(date +%Y-%m-%d) - D1 Batch Error Propagation
**Learning:** Cloudflare D1 `db.batch()` treats all queries as a single transaction under the hood for error handling. If a single query fails (e.g. referencing a missing table), the entire batch fails and throws an error, even if other queries in the batch were valid.
**Action:** When converting multiple `try/catch` wrapped `db.prepare()` calls into a single `db.batch()`, consider if partial failures were previously tolerated. If they were, be aware that `db.batch` changes the failure mode to all-or-nothing.
