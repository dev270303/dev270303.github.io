# Query Theatre

**Live:** https://dev270303.github.io/query-theatre/

You write SQL top to bottom; a database runs it as FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT. Query Theatre plays that order back: rows are dropped, paired, grouped and sorted on stage, while the clause that is running lights up in your query.

`engine.js` is a small SQL engine written for this page (SELECT with joins, filters, aggregates, grouping, sorting and limits). It records each step so it can be animated, and explains errors in plain words, including the classic "WHERE can't see a SELECT alias".
