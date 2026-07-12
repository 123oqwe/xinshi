# 信石 API 文档

## 认证

所有 API（除组织注册外）需要 Bearer token 认证：

```
Authorization: Bearer <api_key>
```

API Key 在注册组织时生成，只显示一次。也可通过 httpOnly cookie 自动携带。

---

## 1. 组织管理

### POST /api/organizations
注册组织，获取 API Key。

**请求体：**
```json
{
  "name": "My Company",
  "industry": "tech",
  "contactEmail": "admin@company.com"
}
```

**响应 (201)：**
```json
{
  "id": "uuid",
  "name": "My Company",
  "apiKey": "xs_xxxxxxxxxxxxxxxx"
}
```

> ⚠️ apiKey 只返回一次，请妥善保存。

---

## 2. AI 助手管理

### POST /api/assistants
注册 AI 助手。需要认证。

**请求体：**
```json
{
  "name": "Procurement Bot",
  "description": "Handles supplier selection",
  "modelVersion": "gpt-4o",
  "capabilities": { "type": "procurement" }
}
```

**响应 (201)：**
```json
{
  "id": "uuid",
  "orgId": "uuid",
  "name": "Procurement Bot",
  "description": "Handles supplier selection",
  "modelVersion": "gpt-4o",
  "capabilities": { "type": "procurement" },
  "creditScore": 70,
  "status": "active",
  "createdAt": "2026-01-01T00:00:00.000Z"
}
```

### GET /api/assistants
获取当前组织的所有助手。需要认证。

### GET /api/assistants/:id
获取助手详情（含信用分历史和最近决策）。需要认证。

### GET /api/assistants/:id/score
获取助手信用分。需要认证。

**响应：**
```json
{
  "id": "uuid",
  "name": "Procurement Bot",
  "creditScore": 65,
  "status": "active"
}
```

### POST /api/assistants/:id/reactivate
恢复被暂停的助手（信用分重置为 60）。需要认证。

**响应：**
```json
{
  "id": "uuid",
  "name": "Procurement Bot",
  "creditScore": 60,
  "status": "active",
  "message": "Assistant reactivated. Credit score reset to 60."
}
```

---

## 3. 规则管理

### POST /api/rules
创建验证规则。需要认证。

**请求体：**
```json
{
  "name": "Amount Limit",
  "type": "threshold",
  "config": {
    "field": "amount",
    "operator": ">",
    "value": 10000
  }
}
```

**规则类型：**

| type | config 字段 | 说明 |
|------|------------|------|
| threshold | field, operator, value | 字段值超过阈值则违规 |
| whitelist | field, list | 字段值不在白名单则违规 |
| blacklist | field, list | 字段值在黑名单则违规 |
| required_field | field | 字段缺失则违规 |

**config.field 支持点号嵌套：** `output.confidence`、`input.amount`

### GET /api/rules
获取当前组织的所有规则。需要认证。

### PATCH /api/rules/:id
更新规则（启用/禁用/改名）。需要认证。

**请求体：**
```json
{ "enabled": false }
```

### DELETE /api/rules/:id
删除规则。需要认证。

---

## 4. 决策存证

### POST /api/decisions
提交决策存证（核心 API）。需要认证。

**请求体：**
```json
{
  "assistantId": "uuid",
  "decisionType": "purchase",
  "inputData": { "amount": 5000, "supplier": "acme" },
  "reasoningSummary": "Acme has good track record, amount within budget",
  "outputResult": { "action": "approve", "confidence": 0.92 }
}
```

**处理流程：**
1. 验证助手属于当前组织
2. 检查助手是否被暂停（暂停则拒绝）
3. 获取上一条决策的 hash 作为 prevHash
4. 计算 HMAC-SHA256 哈希接入哈希链
5. 存储决策记录
6. 运行所有启用的验证规则
7. 根据最严重的验证结果更新信用分
   - pass: +1
   - warning: -2
   - violation: -10
8. 信用分 <50 则自动暂停助手

**响应 (201)：**
```json
{
  "id": "uuid",
  "hash": "hex string",
  "prevHash": "hex string or 'genesis'",
  "timestamp": "2026-01-01T00:00:00.000Z",
  "verificationResults": [
    { "ruleId": "uuid", "result": "pass", "detail": "amount=5000 within threshold" }
  ],
  "worstResult": "pass",
  "newCreditScore": 71
}
```

### GET /api/decisions
获取决策列表。需要认证。

**Query 参数：**
- assistantId (可选): 按助手筛选
- limit (可选, 默认 50, 最大 200)
- offset (可选, 默认 0)

### GET /api/decisions/:id
获取决策详情（含验证结果和信用分变动）。需要认证。

---

## 5. 审计

### GET /api/audit/verify-chain
验证哈希链完整性。需要认证。

**响应：**
```json
{
  "valid": true,
  "totalDecisions": 42,
  "brokenAt": null
}
```

如果链断裂：
```json
{
  "valid": false,
  "totalDecisions": 42,
  "brokenAt": 15
}
```

---

## 6. 仪表盘

### GET /api/dashboard/:orgId
获取组织仪表盘数据。需要认证（orgId 从认证身份获取，忽略路径参数）。

**响应：**
```json
{
  "totalDecisions": 42,
  "passCount": 35,
  "warningCount": 3,
  "violationCount": 4,
  "passRate": 83.3,
  "assistants": [
    { "id": "uuid", "name": "Bot1", "creditScore": 65, "status": "active" }
  ],
  "chainValid": true,
  "chainBrokenAt": null,
  "recentDecisions": [...]
}
```

---

## 信用分规则

| 事件 | 分数变化 |
|------|---------|
| 初始分数 | 70 |
| 验证通过 (pass) | +1 |
| 验证警告 (warning) | -2 |
| 验证违规 (violation) | -10 |
| 信用分 <50 | 自动暂停 |
| 手动恢复 | 重置为 60 |
| 分数范围 | 0-100 |

---

## 哈希链说明

- 每条决策的 hash = HMAC-SHA256(server_secret, prevHash + decision_content)
- 第一条决策的 prevHash = "genesis"
- 哈希链保证：篡改任何一条决策 → 后续所有 hash 不匹配 → verify-chain 检测到断裂
- HMAC 使用服务器端密钥，即使数据库泄露也无法伪造有效哈希

---

## 错误响应

所有错误使用统一格式：

```json
{
  "error": "描述信息",
  "code": "ERROR_CODE"
}
```

常见状态码：
- 400: 请求参数错误
- 401: 未认证
- 403: 权限不足（如助手被暂停）
- 404: 资源不存在
- 429: 速率限制
- 500: 服务器内部错误
