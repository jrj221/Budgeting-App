# Budget Backend

AWS SAM project: DynamoDB tables, Cognito User Pool, API Gateway HTTP API, and Lambda handlers.
All infrastructure is defined in [template.yaml](template.yaml) — schema and API changes are made by
editing that file and redeploying, never via the AWS console.

## Prerequisites

- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- AWS CLI configured with credentials (`aws configure`)
- Node.js 24+
- Docker (for `sam local` and DynamoDB Local)

## Local development

```bash
npm install
sam build

# Optional: run DynamoDB Local for offline testing
docker run -p 8000:8000 amazon/dynamodb-local

# Start the API locally (set DDB_ENDPOINT via env override if using DynamoDB Local)
sam local start-api
```

## Deploy

```bash
sam build
sam deploy                    # deploys the `dev` stage per samconfig.toml
sam deploy --config-env prod  # deploys the `prod` stage
```

The first deploy prompts for confirmation (`confirm_changeset = true`); subsequent deploys to the same
stack reuse the saved config in `samconfig.toml`.

After deploying, note the `ApiUrl`, `UserPoolId`, and `UserPoolClientId` stack outputs — the web and
iOS clients need these to talk to the backend:

```bash
aws cloudformation describe-stacks --stack-name budget-dev --query 'Stacks[0].Outputs'
```

## Validate without deploying

```bash
sam validate --lint
```

## Tables

| Table | PK | SK | Notes |
|---|---|---|---|
| Users | `id` | — | PK is the Cognito `sub` |
| Budgets | `id` | — | GSI `byOwner` (ownerUserId, createdAt); also holds `requireNamedTransactions`/`schemeId` prefs |
| BudgetMembers | `budgetId` | `userId` | `role`: `owner`\|`member`; GSI `byUser` (userId, budgetId) answers "which budgets am I in" |
| BudgetInvites | `id` | — | GSI `byInvitedEmail` (invitedEmail, status) for "my pending invites"; GSI `byBudget` (budgetId, createdAt) for cascade delete |
| Transactions | `budgetId` | `id` | |
| Categories | `budgetId` | `id` | |
| Goals | `budgetId` | `id` | |

Every budget-scoped endpoint checks `BudgetMembers` for the caller before touching data (`lib/membership.ts`).
Deleting a budget cascades across Transactions/Categories/Goals/BudgetMembers/BudgetInvites (`lib/cascade.ts`).

See the plan doc (`~/.claude/plans/tidy-inventing-shannon.md` at time of writing) for full schema rationale,
the polling sync protocol, and the phased delivery plan (this backend is Phase 1).

## API surface

All routes require a Cognito ID-token JWT (`Authorization: Bearer <idToken>`) — there are no public routes.

- `POST /budgets`, `GET /budgets/mine`, `GET /budgets/{budgetId}`, `DELETE /budgets/{budgetId}` (owner only)
- `GET /budgets/{budgetId}/members`, `DELETE /budgets/{budgetId}/members/{userId}` (owner only), `POST /budgets/{budgetId}/leave`
- `POST /budgets/{budgetId}/invites` (owner only), `GET /invites/mine`, `POST /invites/{inviteId}/accept`, `POST /invites/{inviteId}/decline`
- `GET /budgets/{budgetId}/data` — full snapshot `{ transactions, categories, goals, updatedAt }`
- `POST|PUT|DELETE /budgets/{budgetId}/transactions[/{id}]`
- `POST|PUT|DELETE /budgets/{budgetId}/categories[/{id}]`
- `POST|PUT|DELETE /budgets/{budgetId}/goals[/{id}]`
- `PUT /budgets/{budgetId}/preferences`
