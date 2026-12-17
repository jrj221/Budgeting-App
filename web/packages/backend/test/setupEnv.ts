// Runs once per test file, before any imports of handler modules happen in that file's
// own setup — handler modules read TABLES from process.env at import time (see lib/ddb.ts),
// so env vars must be set before the first `import` of any handler/lib module.
process.env.USERS_TABLE = 'test-users';
process.env.BUDGETS_TABLE = 'test-budgets';
process.env.BUDGET_MEMBERS_TABLE = 'test-budget-members';
process.env.BUDGET_INVITES_TABLE = 'test-budget-invites';
process.env.TRANSACTIONS_TABLE = 'test-transactions';
process.env.CATEGORIES_TABLE = 'test-categories';
process.env.GOALS_TABLE = 'test-goals';
process.env.USER_POOL_ID = 'test-pool';
process.env.USER_POOL_CLIENT_ID = 'test-client';
