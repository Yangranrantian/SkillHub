# SkillHub AI 架构说明

## 文档目标

本文档面向接手该项目的开发者，说明当前系统的运行结构、代码分层、关键模块职责、主要数据流，以及配置与外部依赖的落点。内容以当前代码仓库为准，不包含产品规划层面的设想。

## 架构概览

SkillHub AI 采用前后端分离架构：

- 前端使用 Vue 3 + Vite，负责页面渲染、交互流程、登录态管理和 OpenClaw 前端接入
- 后端使用 FastAPI，负责认证、权限、Skill 管理、融合分析、自我演进、沙箱验证、注册回流和配置透出
- 持久化依赖 MySQL
- 文件类资产依赖本地磁盘目录
- AI 与聊天相关能力依赖 OpenClaw Gateway、OpenClaw 本地 sessions 目录以及大模型 API Key

```mermaid
flowchart LR
    A["浏览器前端 Vue 3"] -->|HTTP /api| B["FastAPI 后端"]
    A -->|WebSocket / 配置回退| C["OpenClaw Gateway"]
    B --> D["MySQL"]
    B --> E["上传目录 / 沙箱目录 / 生产目录"]
    B --> F["OpenClaw Skills 目录"]
    B --> G["OpenClaw Sessions 目录"]
    B --> H["大模型能力"]
```

## 运行时拓扑

### 前端

- 开发服务器默认端口 `3000`
- 在开发模式下，Vite 将 `/api` 代理到 `http://localhost:8000`
- Axios 统一以 `/api` 为基准路径

### 后端

- 通过 [backend/run.py](/D:/person_project/skillhub-AI/backend/run.py) 启动 Uvicorn
- FastAPI 应用定义在 [backend/app/main.py](/D:/person_project/skillhub-AI/backend/app/main.py)
- 启动时通过 `lifespan` 执行数据库初始化、schema 同步和默认管理员创建

### 数据与文件

- 结构化数据存放在 MySQL
- 上传的 zip 包和分环境 Skill 副本存放在本地目录
- OpenClaw 工作区目录用于同步 Skill 解压结果
- OpenClaw sessions 目录用于读取本地聊天历史

## 后端架构

后端整体采用相对标准的分层结构：

```text
api -> services -> repositories -> models -> database
                 -> filesystem / external services
```

### `app/core`

职责：

- 读取环境变量与默认配置
- JWT 与密码哈希逻辑
- 生命周期管理
- 通用异常定义

关键文件：

- [backend/app/core/config.py](/D:/person_project/skillhub-AI/backend/app/core/config.py)
- [backend/app/core/security.py](/D:/person_project/skillhub-AI/backend/app/core/security.py)
- [backend/app/core/events.py](/D:/person_project/skillhub-AI/backend/app/core/events.py)

说明：

- 配置类通过 `BaseSettings` 从 `.env` 读取
- JWT 基于 `SECRET_KEY` 和 `ALGORITHM`
- 当前密码哈希使用 SHA256，自定义实现较轻量，没有引入更重的密码算法库

### `app/models`

职责：

- 定义 SQLAlchemy 模型
- 提供数据库引擎、会话和建表逻辑
- 在应用启动时执行 schema 自动补齐

关键文件：

- [backend/app/models/base.py](/D:/person_project/skillhub-AI/backend/app/models/base.py)
- [backend/app/models/skill.py](/D:/person_project/skillhub-AI/backend/app/models/skill.py)
- [backend/app/models/user.py](/D:/person_project/skillhub-AI/backend/app/models/user.py)

特点：

- `init_db()` 会在启动时建表
- `ensure_schema_updates()` 会尝试为已有表补字段和索引
- `create_default_admin()` 会根据环境变量自动创建默认管理员

### `app/repositories`

职责：

- 封装数据库查询和写入
- 将筛选、排序、统计等查询逻辑从 service 中剥离

典型文件：

- [backend/app/repositories/skill_repo.py](/D:/person_project/skillhub-AI/backend/app/repositories/skill_repo.py)
- [backend/app/repositories/user_repo.py](/D:/person_project/skillhub-AI/backend/app/repositories/user_repo.py)
- [backend/app/repositories/fusion_history_repo.py](/D:/person_project/skillhub-AI/backend/app/repositories/fusion_history_repo.py)
- [backend/app/repositories/verification_record_repo.py](/D:/person_project/skillhub-AI/backend/app/repositories/verification_record_repo.py)

### `app/services`

职责：

- 组合 repository、文件系统和外部依赖完成业务流程
- 对 API 层提供稳定的业务接口

关键服务：

- [backend/app/services/auth_service.py](/D:/person_project/skillhub-AI/backend/app/services/auth_service.py)
- [backend/app/services/user_service.py](/D:/person_project/skillhub-AI/backend/app/services/user_service.py)
- [backend/app/services/organization_service.py](/D:/person_project/skillhub-AI/backend/app/services/organization_service.py)
- [backend/app/services/skill_service.py](/D:/person_project/skillhub-AI/backend/app/services/skill_service.py)
- [backend/app/services/evolution_service.py](/D:/person_project/skillhub-AI/backend/app/services/evolution_service.py)
- [backend/app/services/openclaw_local_history_service.py](/D:/person_project/skillhub-AI/backend/app/services/openclaw_local_history_service.py)

其中 `skill_service.py` 是后端最核心的业务编排层，负责：

- Skill 列表与详情
- 上传、更新、删除
- zip 解析
- 沙箱/生产环境路径解析
- OpenClaw 工作区同步
- 融合分析与候选 Skill 生成
- 验证记录与替换映射处理

### `app/api/v1`

职责：

- 定义 HTTP 路由
- 参数接收与响应模型绑定
- 通过依赖注入拿到当前用户和数据库会话

路由聚合入口：

- [backend/app/api/v1/__init__.py](/D:/person_project/skillhub-AI/backend/app/api/v1/__init__.py)

主要接口模块：

- [backend/app/api/v1/auth.py](/D:/person_project/skillhub-AI/backend/app/api/v1/auth.py)
- [backend/app/api/v1/skills.py](/D:/person_project/skillhub-AI/backend/app/api/v1/skills.py)
- [backend/app/api/v1/evolution.py](/D:/person_project/skillhub-AI/backend/app/api/v1/evolution.py)
- [backend/app/api/v1/openclaw.py](/D:/person_project/skillhub-AI/backend/app/api/v1/openclaw.py)

所有业务路由最终统一挂载在 `/api` 前缀下。

## 后端核心模块职责

### 认证与用户体系

相关代码：

- [backend/app/api/v1/auth.py](/D:/person_project/skillhub-AI/backend/app/api/v1/auth.py)
- [backend/app/services/auth_service.py](/D:/person_project/skillhub-AI/backend/app/services/auth_service.py)
- [backend/app/core/security.py](/D:/person_project/skillhub-AI/backend/app/core/security.py)

职责：

- 登录、注册
- JWT 签发与校验
- 当前用户解析
- 用户角色控制
- 组织和项目映射维护

当前角色模型：

- `super_admin`
- `org_admin`
- `normal`

权限约束在两个层面体现：

- 后端通过 `get_current_user` 和业务校验控制实际权限
- 前端通过路由元信息和守卫做界面层拦截

### Skill 管理

相关代码：

- [backend/app/api/v1/skills.py](/D:/person_project/skillhub-AI/backend/app/api/v1/skills.py)
- [backend/app/services/skill_service.py](/D:/person_project/skillhub-AI/backend/app/services/skill_service.py)
- [backend/app/repositories/skill_repo.py](/D:/person_project/skillhub-AI/backend/app/repositories/skill_repo.py)

职责：

- 按归属、业务类型、项目、关键字搜索 Skill
- 处理 Skill 上传与 zip 落盘
- 维护下载次数、版本、环境标记、验证状态、注册状态
- 控制不同角色对 `public / organization / project` 级别 Skill 的访问范围

### 融合分析与替换映射

相关代码主要位于 `skills.py` 和 `skill_service.py`。

职责：

- 读取多个已有 Skill
- 生成融合分析历史
- 产生候选 Skill
- 记录组织级 Skill 对项目级 Skill 的替换关系
- 支持替换回滚

持久化表：

- `fusion_analysis_history`
- `skill_replacement_mappings`

### 自我演进

相关代码：

- [backend/app/api/v1/evolution.py](/D:/person_project/skillhub-AI/backend/app/api/v1/evolution.py)
- [backend/app/services/evolution_service.py](/D:/person_project/skillhub-AI/backend/app/services/evolution_service.py)

职责：

- 提供按时间窗口聚合的日志洞察
- 生成高频动作候选 Skill
- 输出行动详情和多智能体时间线
- 调用 `skill_service` 生成演进 Skill

现状说明：

- 当前演进数据明显带有 mock/模拟色彩
- 如果后续对接真实日志来源，这一层应优先重构为独立的数据接入与分析模块

### 沙箱验证与注册回流

相关代码分散在 `skills.py`、`skill_service.py` 以及前端验证页面。

职责：

- 拉取沙箱环境 Skill
- 保存验证记录
- 记录评分、加权结果、通过状态
- 支持查看和删除验证历史
- 支持注册回流与环境切换后的业务流转

持久化表：

- `skill_verification_records`

### OpenClaw 集成

相关代码：

- [backend/app/api/v1/openclaw.py](/D:/person_project/skillhub-AI/backend/app/api/v1/openclaw.py)
- [backend/app/services/openclaw_local_history_service.py](/D:/person_project/skillhub-AI/backend/app/services/openclaw_local_history_service.py)

职责：

- 对前端透出 Gateway 配置
- 读取本地 sessions 目录
- 解析会话文件与消息块
- 清洗用户消息中的不可信前缀和时间戳
- 归并工具调用与工具结果块

现状说明：

- `/openclaw/chat` 当前返回 `501`，说明聊天主链路并未由后端代理完成
- 当前设计更像“前端直连网关 + 后端补充配置和本地历史”

## 数据模型

### 核心业务表

- `skills`：Skill 主表
- `fusion_analysis_history`：融合分析历史
- `skill_verification_records`：验证记录
- `skill_replacement_mappings`：替换映射

### 用户与组织表

- `users`
- `user_organizations`
- `organizations`
- `organization_units`

### `skills` 表中的关键字段

- `ownership`：归属层级
- `business_type`：业务类型
- `organization_name` / `project_name`：组织与项目维度
- `verification_status`：验证状态
- `registration_status`：注册状态
- `source_skill_ids`：来源 Skill 或来源日志的关联信息
- `environment`：当前处于 `sandbox` 还是 `production`

## 文件系统架构

这个项目不仅依赖数据库，也明显依赖本地目录。

### 目录类型

- `UPLOAD_DIR`：原始上传文件目录
- `SANDBOX_SKILL_DIR`：沙箱 Skill 目录
- `PRODUCTION_SKILL_DIR`：生产 Skill 目录
- `OPENCLAW_SKILLS_DIR`：同步给 OpenClaw 工作区的目录
- `OPENCLAW_SESSIONS_DIR`：OpenClaw 本地会话历史目录

### 路径解析规则

`skill_service` 中对路径的处理有两类：

- 如果配置值是绝对路径，则直接使用
- 如果配置值是相对路径，则挂到 `UPLOAD_DIR` 下

这意味着迁移环境时要特别注意：

- Windows 与 Linux 路径风格差异
- 目录是否提前存在
- 运行账户是否有读写权限

## 前端架构

前端整体是典型的 Vue 单页应用。

### 启动入口

- [frontend/src/main.js](/D:/person_project/skillhub-AI/frontend/src/main.js)

职责：

- 创建 Vue 应用
- 注册 Pinia、Router、Element Plus
- 初始化用户认证状态
- 初始化主题状态

### 路由层

相关代码：

- [frontend/src/router/index.js](/D:/person_project/skillhub-AI/frontend/src/router/index.js)
- [frontend/src/router/guards.js](/D:/person_project/skillhub-AI/frontend/src/router/guards.js)

当前主要页面：

- `/`：资源市场
- `/login`：登录
- `/register`：注册
- `/upload`：上传资源
- `/skill/:id`：Skill 详情
- `/users`：用户管理
- `/fusion`：融合分析
- `/self-evolution`：自我演进
- `/sandbox-verify`：沙箱验证
- `/registration-backflow`：注册回流

权限控制方式：

- `requiresAuth`
- `requiresAdmin`
- `requiresSuperAdmin`

### 状态管理

相关代码：

- [frontend/src/stores/modules/user.js](/D:/person_project/skillhub-AI/frontend/src/stores/modules/user.js)
- [frontend/src/stores/modules/app.js](/D:/person_project/skillhub-AI/frontend/src/stores/modules/app.js)

职责：

- 用户登录态、角色、组织、项目列表持久化
- 主题状态管理
- 页面全局 loading 状态管理

本地存储特点：

- 兼容旧版 localStorage key
- 启动时会自动迁移到 `skillhub_*` 命名空间

### 请求层

相关代码：

- [frontend/src/utils/request.js](/D:/person_project/skillhub-AI/frontend/src/utils/request.js)
- [frontend/src/api/skill.js](/D:/person_project/skillhub-AI/frontend/src/api/skill.js)

职责：

- 统一 Axios 实例
- 自动注入 Bearer Token
- 对 401/403/404/500 做统一错误提示
- 将页面调用与具体接口地址解耦

### 视图层

`src/views` 下页面承担了较多页面级业务逻辑，尤其是：

- [frontend/src/views/Home.vue](/D:/person_project/skillhub-AI/frontend/src/views/Home.vue)
- [frontend/src/views/FusionAnalysis.vue](/D:/person_project/skillhub-AI/frontend/src/views/FusionAnalysis.vue)
- [frontend/src/views/SandboxVerify.vue](/D:/person_project/skillhub-AI/frontend/src/views/SandboxVerify.vue)
- [frontend/src/views/SelfEvolution.vue](/D:/person_project/skillhub-AI/frontend/src/views/SelfEvolution.vue)

这几个页面文件体量较大，后续如果继续演进，优先考虑把页面内的状态和业务流程拆到 composables 或更细的组件中。

## 关键业务流

### 1. Skill 上传流

1. 前端上传 zip
2. 后端校验扩展名、当前用户、表单字段
3. 文件先落到 `UPLOAD_DIR`
4. `skill_service` 创建数据库记录
5. 需要时再同步到沙箱、生产或 OpenClaw 目录

### 2. 资源市场浏览流

1. 前端首页组装筛选条件
2. 调用 `/api/skills`
3. 后端根据角色、归属、项目、组织做可见性过滤
4. 返回列表给前端展示

### 3. 演进生成流

1. 前端获取洞察和候选动作
2. 用户选择动作
3. 后端生成候选 Skill 元数据
4. 调用 `skill_service` 生成演进 Skill
5. 后续进入沙箱验证

### 4. 沙箱验证流

1. 前端获取沙箱 Skill 列表
2. 用户选择待验证 Skill
3. 通过 OpenClaw 会话或快照完成交互验证
4. 提交评分和判定
5. 后端保存验证记录并更新状态

### 5. OpenClaw 本地历史读取流

1. 前端请求本地 sessions 或指定 session 历史
2. 后端读取 `OPENCLAW_SESSIONS_DIR`
3. 解析 `sessions.json` 和 `*.jsonl`
4. 规范化消息块后返回前端

## 配置与外部依赖

### 强依赖

- MySQL
- 可读写的本地文件目录

### 条件依赖

- OpenClaw Gateway
- OpenClaw Sessions 本地目录
- 大模型 API Key

如果这些条件依赖没有配置好，系统通常不会完全不可启动，但相关页面会出现功能退化，例如：

- 无法读取聊天配置
- 无法展示本地会话历史
- 无法完成依赖模型的生成流程

## 安全与权限

### 当前实现

- JWT 作为登录态
- 前端本地存储 token
- 后端基于角色和业务规则做权限校验

### 当前风险点

- 密码哈希使用 SHA256，安全性上不如带盐慢哈希方案
- `.env` 中包含大量敏感配置，环境管理需要谨慎
- 文件系统路径由配置驱动，错误配置可能造成越权读写或目录污染

## 维护建议

### 优先关注的高耦合区

- [backend/app/services/skill_service.py](/D:/person_project/skillhub-AI/backend/app/services/skill_service.py)
- [frontend/src/views/SandboxVerify.vue](/D:/person_project/skillhub-AI/frontend/src/views/SandboxVerify.vue)
- [frontend/src/views/SelfEvolution.vue](/D:/person_project/skillhub-AI/frontend/src/views/SelfEvolution.vue)

这些位置承担了过多流程编排职责，是后续维护和重构的重点区域。

### 接手后建议优先补齐的内容

- 后端自动化测试
- 环境变量分层说明
- 部署文档
- OpenClaw 与大模型的真实链路说明
- 数据字典和状态流转说明

### 修改代码时的建议切入点

- 改接口：优先从 `api -> service -> repository` 顺序追踪
- 改权限：同时检查后端校验和前端路由守卫
- 改路径：同时检查 `.env`、`config.py` 和 `skill_service.py`
- 改聊天或历史：同时检查前端 OpenClaw 配置、后端 OpenClaw API 和本地历史解析服务
