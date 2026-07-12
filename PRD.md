# 信石 (Xinshi) · AI 信任基础设施 · 工程PRD

## 1. 产品定位

AI 决策存证 + 验证 + 信用评分平台。让 AI 的每次商业决策都可追溯、可验证、可追责。

## 2. 核心用户故事

- 中小企业主：注册组织 → 注册 AI 助手 → 配置规则 → 查看 AI 决策存证 → 查看 AI 信用分
- 开发者：通过 API 提交 AI 决策存证 → 查询验证结果 → 获取信用评分
- 审计员：浏览决策日志 → 验证哈希链完整性 → 导出审计报告

## 3. 功能清单

### 3.1 组织管理
- 组织注册（名称、行业、联系人）
- API Key 生成与管理

### 3.2 AI 助手管理
- 注册 AI 助手（名称、描述、模型版本、能力范围）
- 查看 AI 助手信用分及历史变化

### 3.3 规则配置
- 创建验证规则（如"采购金额 >10000 必须人工审批"）
- 规则类型：阈值检查、白名单/黑名单、必填字段
- 规则启用/禁用

### 3.4 决策存证
- API 提交决策记录：AI 助手 ID、决策类型、输入数据、推理摘要、输出结果、时间戳
- 每条决策生成哈希并接入哈希链（前一条哈希 + 当前内容 → 当前哈希）
- 存证不可篡改（哈希链验证）

### 3.5 决策验证
- 自动根据规则验证每条决策
- 验证结果：通过/警告/违规
- 违规决策标记并通知

### 3.6 信用评分
- 每条决策验证结果影响 AI 助手信用分
- 通过 +1，警告 -2，违规 -10
- 信用分 0-100，初始 70
- 信用分 <50 时标记为"高风险"

### 3.7 仪表盘
- 决策总数、通过率、违规数
- AI 助手信用分排名
- 哈希链完整性状态
- 最近决策列表

## 4. 数据模型

### organizations
- id (UUID, PK)
- name (TEXT)
- industry (TEXT)
- contact_email (TEXT)
- api_key_hash (TEXT, unique)
- created_at (TIMESTAMP)

### ai_assistants
- id (UUID, PK)
- org_id (UUID, FK)
- name (TEXT)
- description (TEXT)
- model_version (TEXT)
- capabilities (JSON)
- credit_score (INT, default 70)
- status (TEXT: active/suspended)
- created_at (TIMESTAMP)

### rules
- id (UUID, PK)
- org_id (UUID, FK)
- name (TEXT)
- type (TEXT: threshold/whitelist/blacklist/required_field)
- config (JSON)
- enabled (BOOLEAN, default true)
- created_at (TIMESTAMP)

### decisions
- id (UUID, PK)
- org_id (UUID, FK)
- assistant_id (UUID, FK)
- decision_type (TEXT)
- input_data (JSON)
- reasoning_summary (TEXT)
- output_result (JSON)
- hash (TEXT, unique)
- prev_hash (TEXT)
- timestamp (TIMESTAMP)
- created_at (TIMESTAMP)

### verifications
- id (UUID, PK)
- decision_id (UUID, FK)
- rule_id (UUID, FK)
- result (TEXT: pass/warning/violation)
- detail (TEXT)
- created_at (TIMESTAMP)

### credit_events
- id (UUID, PK)
- assistant_id (UUID, FK)
- decision_id (UUID, FK)
- delta (INT)
- reason (TEXT)
- created_at (TIMESTAMP)

## 5. API 设计

### POST /api/organizations
注册组织，返回 API Key

### POST /api/assistants
注册 AI 助手（需 API Key）

### GET /api/assistants/:id/score
获取 AI 助手信用分

### POST /api/rules
创建规则

### POST /api/decisions
提交决策存证（核心 API）
请求体: { assistant_id, decision_type, input_data, reasoning_summary, output_result }
自动: 生成哈希 → 接入哈希链 → 运行规则验证 → 更新信用分

### GET /api/decisions
查询决策列表（支持筛选: org_id, assistant_id, date_range）

### GET /api/decisions/:id
获取决策详情（含验证结果）

### GET /api/audit/verify-chain
验证哈希链完整性

### GET /api/dashboard/:org_id
获取仪表盘统计数据

## 6. 哈希链设计

- 每条决策的 hash = SHA256(prev_hash + JSON.stringify(decision_content))
- 第一条决策的 prev_hash = "genesis"
- 验证: 从头遍历，每条 hash 重新计算并比对
- 篡改任何一条 → 后续所有 hash 不匹配

## 7. 技术栈

- 前端: Next.js 14 (App Router) + TypeScript + Tailwind CSS
- 后端: Next.js API Routes
- 数据库: SQLite (Prisma ORM)
- 测试: Vitest
- 哈希: Node.js crypto (SHA-256)

## 8. 前端页面

- / : 仪表盘（统计数据 + 图表）
- /organizations/register : 组织注册
- /assistants : AI 助手列表 + 信用分
- /assistants/:id : 助手详情 + 信用分历史
- /rules : 规则列表 + 创建
- /decisions : 决策列表（表格 + 筛选）
- /decisions/:id : 决策详情（含验证结果 + 哈希链信息）
- /audit : 审计页（哈希链验证 + 导出）

## 9. 非功能要求

- API Key 通过 Bearer token 认证
- 输入校验: 所有 API 输入做类型检查和长度限制
- 哈希链: 任何篡改可检测
- 错误处理: 统一错误响应格式 { error: string, code: string }
- 响应时间: API <200ms (本地 SQLite)

## 10. 不做的事

- 不做用户登录/权限系统（MVP 用 API Key）
- 不做真实区块链（用哈希链模拟不可篡改性）
- 不做 AI 模型集成（只做存证和验证，不做推理）
- 不做支付系统
