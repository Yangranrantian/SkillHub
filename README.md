# SkillHub AI

## 项目简介

SkillHub AI 是一个面向内部技能资产沉淀与治理的全栈项目。系统围绕 Skill 资源的上传、检索、详情查看、权限控制、融合分析、自我演进、沙箱验证和注册回流等流程展开，目标是把分散的 Skill 包、验证记录和演进结果统一纳入一个可管理的平台。

这份 README 面向接手项目的开发者，重点说明代码结构、运行方式、配置项和联调关系，不作为对外产品介绍。

## 技术栈

### 前端

- Vue 3
- Vite
- Pinia
- Vue Router
- Element Plus
- Axios
- Vitest

### 后端

- FastAPI
- Uvicorn
- SQLAlchemy 2.x
- Pydantic / pydantic-settings
- PyJWT
- PyMySQL

### 外部依赖

- MySQL
- OpenClaw Gateway
- OpenClaw 本地会话目录
- BigModel API Key 对应的大模型能力

## 目录结构

```text
skillhub-AI/
├─ backend/
│  ├─ app/
│  │  ├─ api/v1/              # 后端接口入口
│  │  ├─ core/                # 配置、安全、生命周期、异常
│  │  ├─ models/              # SQLAlchemy 模型与数据库初始化
│  │  ├─ repositories/        # 数据访问层
│  │  ├─ schemas/             # 请求/响应模型
│  │  ├─ services/            # 业务逻辑层
│  │  └─ utils/               # 日志等工具
│  ├─ .env                    # 本地真实配置，开发者自行维护
│  ├─ .env.example            # 配置模板
│  ├─ requirements.txt
│  └─ run.py                  # 后端启动入口
└─ frontend/
   ├─ src/
   │  ├─ api/                 # 前端接口封装
   │  ├─ components/          # 通用组件与聊天/追踪块组件
   │  ├─ composables/         # 组合式逻辑
   │  ├─ config/              # OpenClaw 相关前端配置
   │  ├─ router/              # 路由与权限守卫
   │  ├─ services/            # 前端服务层
   │  ├─ stores/              # Pinia 状态管理
   │  ├─ styles/              # 全局样式
   │  ├─ utils/               # 请求、存储、校验等工具
   │  └─ views/               # 页面级视图
   ├─ package.json
   ├─ vite.config.js
   └─ nginx.conf
```

## 核心功能概览

- 资源市场：浏览、筛选、搜索 Skill 资源
- 资源上传：上传 zip 包并落库
- 用户与组织管理：登录、注册、角色控制、组织/项目映射
- 融合分析：基于多个 Skill 生成分析结果和候选 Skill
- 自我演进：基于日志洞察生成候选 Skill
- 沙箱验证：对候选 Skill 进行对话验证、评分和通过判定
- 注册回流：将验证后的结果回写到生产侧流程
- OpenClaw 联动：读取配置、展示本地会话历史、支持前端直连网关

## 本地开发前准备

### 必备环境

- Python 3.12+ 或兼容当前依赖的 Python 版本
- `uv`
- Node.js 18+ 与 npm
- MySQL 8.x 或兼容版本

### 关键配置文件

后端配置集中在 [backend/.env.example](/D:/person_project/skillhub-AI/backend/.env.example)。实际运行时使用 [backend/.env](/D:/person_project/skillhub-AI/backend/.env)，开发者需要自行填写数据库、路径和 token。

建议流程：

1. 复制 `.env.example` 为 `.env`
2. 按本机环境调整数据库连接
3. 按本机目录调整上传目录、沙箱目录、生产目录、OpenClaw 目录
4. 填写密钥和 token

## 后端启动

在项目根目录执行：

```powershell
uv venv .venv
.\.venv\Scripts\activate
cd backend
uv pip install -r requirements.txt
uv run python run.py
```

后端默认监听 `0.0.0.0:8000`，实际端口由 `.env` 中的 `PORT` 控制。

### 后端首次启动行为

- 应用启动时会自动执行数据库建表
- 如果模型新增字段或索引，会在启动时尝试同步 schema
- 会自动检查默认管理员账号是否存在
- 默认管理员账号来自 `.env` 中的 `ADMIN_WORK_ID`、`ADMIN_NAME`、`ADMIN_PASSWORD`

相关入口：

- [backend/run.py](/D:/person_project/skillhub-AI/backend/run.py)
- [backend/app/main.py](/D:/person_project/skillhub-AI/backend/app/main.py)
- [backend/app/core/events.py](/D:/person_project/skillhub-AI/backend/app/core/events.py)

## 前端启动

在项目根目录执行：

```powershell
cd frontend
npm install
npm run dev
```

前端开发服务器默认端口为 `3000`。

相关配置：

- [frontend/vite.config.js](/D:/person_project/skillhub-AI/frontend/vite.config.js)

## 前后端联调说明

### HTTP 联调

- 前端 Axios 基础路径为 `/api`
- Vite 开发代理会把 `/api` 转发到 `http://localhost:8000`
- 后端把所有业务路由挂载在 `/api` 前缀下

因此本地开发时：

- 前端访问地址通常为 `http://localhost:3000`
- 后端 API 实际地址通常为 `http://localhost:8000/api/...`
- 前端代码中仍统一写 `/api/...`

相关入口：

- [frontend/src/utils/request.js](/D:/person_project/skillhub-AI/frontend/src/utils/request.js)
- [frontend/vite.config.js](/D:/person_project/skillhub-AI/frontend/vite.config.js)
- [backend/app/main.py](/D:/person_project/skillhub-AI/backend/app/main.py)

### OpenClaw 联调

- 前端优先通过 `/api/openclaw/config` 获取网关配置
- 若后端未返回配置，则回退到前端环境变量 `VITE_OPENCLAW_URL`、`VITE_OPENCLAW_TOKEN`、`VITE_OPENCLAW_AUTH_MODE`
- 聊天场景当前偏向前端直连 WebSocket，后端更多承担配置透出和本地历史读取能力

相关入口：

- [frontend/src/config/openclaw.js](/D:/person_project/skillhub-AI/frontend/src/config/openclaw.js)
- [backend/app/api/v1/openclaw.py](/D:/person_project/skillhub-AI/backend/app/api/v1/openclaw.py)

## 环境变量与路径配置说明

以下配置项是接手开发时最需要关注的部分。

### 基础服务

- `DEBUG`：控制 FastAPI 运行模式与日志行为
- `HOST` / `PORT`：后端监听地址
- `CORS_ORIGINS`：跨域来源

### 数据库

- `DATABASE_HOST`
- `DATABASE_PORT`
- `DATABASE_USER`
- `DATABASE_PASSWORD`
- `DATABASE_NAME`
- `DATABASE_URL`

如果设置了 `DATABASE_URL`，会覆盖拆分形式的数据库配置。

### 认证与安全

- `SECRET_KEY`：JWT 签名密钥
- `ALGORITHM`：JWT 算法
- `ACCESS_TOKEN_EXPIRE_DAYS`：登录态有效期

### 文件与目录

- `UPLOAD_DIR`：原始上传文件存储位置，同时也是相对目录回退时的基准目录
- `SANDBOX_SKILL_DIR`：沙箱环境 Skill 存储目录，可为绝对路径或相对目录名
- `PRODUCTION_SKILL_DIR`：生产环境 Skill 存储目录，可为绝对路径或相对目录名
- `OPENCLAW_SKILLS_DIR`：同步到 OpenClaw 工作区的 Skill 目录
- `OPENCLAW_SESSIONS_DIR`：OpenClaw 本地会话历史目录

### 默认管理员

- `ADMIN_WORK_ID`
- `ADMIN_NAME`
- `ADMIN_PASSWORD`

### 外部集成

- `OPENCLAW_GATEWAY_URL`
- `OPENCLAW_GATEWAY_TOKEN`
- `OPENCLAW_AUTH_MODE`
- `BIGMODEL_API_KEY`

## 常见开发入口

### 后端

- [backend/app/api/v1/auth.py](/D:/person_project/skillhub-AI/backend/app/api/v1/auth.py)：认证、用户、组织相关接口
- [backend/app/api/v1/skills.py](/D:/person_project/skillhub-AI/backend/app/api/v1/skills.py)：Skill 主业务接口
- [backend/app/api/v1/evolution.py](/D:/person_project/skillhub-AI/backend/app/api/v1/evolution.py)：自我演进接口
- [backend/app/api/v1/openclaw.py](/D:/person_project/skillhub-AI/backend/app/api/v1/openclaw.py)：OpenClaw 配置与本地历史接口
- [backend/app/services/skill_service.py](/D:/person_project/skillhub-AI/backend/app/services/skill_service.py)：最核心的业务编排层
- [backend/app/models/base.py](/D:/person_project/skillhub-AI/backend/app/models/base.py)：数据库连接、建表和 schema 同步

### 前端

- [frontend/src/views/Home.vue](/D:/person_project/skillhub-AI/frontend/src/views/Home.vue)：资源市场首页
- [frontend/src/views/Upload.vue](/D:/person_project/skillhub-AI/frontend/src/views/Upload.vue)：上传入口
- [frontend/src/views/FusionAnalysis.vue](/D:/person_project/skillhub-AI/frontend/src/views/FusionAnalysis.vue)：融合分析页
- [frontend/src/views/SandboxVerify.vue](/D:/person_project/skillhub-AI/frontend/src/views/SandboxVerify.vue)：沙箱验证页
- [frontend/src/views/SelfEvolution.vue](/D:/person_project/skillhub-AI/frontend/src/views/SelfEvolution.vue)：自我演进页
- [frontend/src/router/index.js](/D:/person_project/skillhub-AI/frontend/src/router/index.js)：页面路由
- [frontend/src/router/guards.js](/D:/person_project/skillhub-AI/frontend/src/router/guards.js)：登录与角色权限控制
- [frontend/src/api/skill.js](/D:/person_project/skillhub-AI/frontend/src/api/skill.js)：Skill 相关接口封装
- [frontend/src/stores/modules/user.js](/D:/person_project/skillhub-AI/frontend/src/stores/modules/user.js)：登录态和角色状态管理

## 测试与构建

### 前端

```powershell
cd frontend
npm run test
npm run build
```

### 后端

当前仓库中没有看到成体系的后端自动化测试入口。接手开发时如果涉及后端核心逻辑改动，建议优先补充服务层或接口层测试。

## 维护注意事项

- 不要把真实 token、密码或本机绝对路径提交到公开仓库
- `backend/.env` 应视为本地敏感配置，不建议作为共享模板
- `frontend/dist` 是构建产物目录，排查问题时优先看 `src`
- 后端大量逻辑依赖文件系统路径，迁移环境时最容易出问题的通常不是代码，而是目录不存在或权限不足
- OpenClaw 相关功能同时依赖网关配置和本地 sessions 目录，二者缺一时功能会部分可用、部分失效
