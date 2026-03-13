from collections import Counter
from datetime import datetime, timedelta

from app.core.exceptions import PermissionDeniedException

from app.services.skill_service import skill_service


class EvolutionService:
    # 模拟的高频业务操作模板（工勘相关）
    DAILY_ACTION_TEMPLATES = {
        '专家评审': {'domain': '工勘管理', 'target_prefix': '评审单'},
        '生成工勘报告': {'domain': '工勘管理', 'target_prefix': '报告'},
        '提交工勘申请': {'domain': '工勘管理', 'target_prefix': '申请单'},
        '审核工勘方案': {'domain': '工勘管理', 'target_prefix': '方案'},
        '分配工勘任务': {'domain': '工勘管理', 'target_prefix': '任务'},
    }
    SUB_AGENTS = [
        '作业管理',
        '智慧工勘',
        '建模仿真',
        '系统设计',
        '设备安装',
        '软调部署与调测',
    ]

    def _resolve_window(self, start_date: str | None = None, end_date: str | None = None):
        end = datetime.strptime(end_date, '%Y-%m-%d').date() if end_date else datetime.now().date()
        start = datetime.strptime(start_date, '%Y-%m-%d').date() if start_date else (end - timedelta(days=6))
        if start > end:
            raise PermissionDeniedException('Invalid evolution date window')
        return start, end

    def _generate_daily_high_frequency_actions(self, date: datetime.date, day_index: int) -> list[dict]:
        """生成某天的高频操作列表（模拟数据）"""
        actions = []
        # 不是所有天都有高频操作，模拟 70% 的概率有数据
        if day_index % 3 == 0:
            return actions  # 这一天没有高频操作
        
        # 根据日期决定当天有哪些高频操作
        action_names = list(self.DAILY_ACTION_TEMPLATES.keys())
        # 每天可能有 1-3 个高频操作
        num_actions = 1 + (day_index % 3)
        
        for i in range(num_actions):
            action_name = action_names[(day_index + i) % len(action_names)]
            template = self.DAILY_ACTION_TEMPLATES[action_name]
            hit_count = 5 + (day_index * 2) + i * 3  # 触发次数
            
            actions.append({
                'log_id': (day_index + 1) * 100 + i + 1,
                'action': action_name,
                'domain': template['domain'],
                'target': f"{template['target_prefix']}-{date.strftime('%m%d')}-{i+1:02d}",
                'hit_count': hit_count,
                'date': date.isoformat(),
                'confidence': round(0.75 + (hit_count % 20) / 100, 2),
                'source_log_ids': [(day_index + 1) * 100 + i + 1],
                'environment': 'production',
            })
        
        return actions

    def _build_daily_insights(self, start_date: str | None = None, end_date: str | None = None) -> dict:
        """构建按天分组的高频操作洞察"""
        start, end = self._resolve_window(start_date, end_date)
        day_count = (end - start).days + 1
        
        daily_insights = []
        all_actions = []
        logs = []
        
        for day_index in range(day_count):
            current_day = start + timedelta(days=day_index)
            day_actions = self._generate_daily_high_frequency_actions(current_day, day_index)
            
            daily_insights.append({
                'date': current_day.isoformat(),
                'display_date': current_day.strftime('%m月%d日'),
                'actions': day_actions,
                'has_actions': len(day_actions) > 0,
            })
            
            all_actions.extend(day_actions)
            logs.extend(day_actions)
        
        # 计算整体统计
        total_triggers = sum(action['hit_count'] for action in all_actions)
        
        return {
            'daily_insights': daily_insights,
            'total_actions': len(all_actions),
            'total_triggers': total_triggers,
            'window': {'start_date': start.isoformat(), 'end_date': end.isoformat()},
            'logs': logs,
        }

    def _build_candidate_skill(self, selected_action: dict | None = None) -> dict:
        """构建候选 Skill 信息"""
        if not selected_action:
            return {
                'title': '等待选择高频操作',
                'description': '请在左侧生产日志流面板中选择某天的高频业务操作，查看对应的 Skill 演进路径。',
                'tags': ['自我演进'],
                'top_action': '等待检测',
                'hit_count': 0,
                'confidence': 0,
                'source_date': None,
                'source_log_ids': [],
            }
        
        action_name = selected_action['action']
        return {
            'title': f'自我演进候选 Skill - {action_name}助手',
            'description': f'根据 {selected_action["date"]} 的高频操作记录，自动沉淀为组织级 {action_name} Skill。',
            'tags': ['自我演进', action_name, '高频操作'],
            'top_action': action_name,
            'hit_count': selected_action['hit_count'],
            'confidence': selected_action['confidence'],
            'source_date': selected_action['date'],
            'source_log_ids': selected_action.get('source_log_ids', []),
        }

    def get_log_stream(self, start_date: str | None = None, end_date: str | None = None) -> dict:
        """获取按天分组的高频操作日志流"""
        insights = self._build_daily_insights(start_date=start_date, end_date=end_date)
        return {
            'success': True,
            'daily_insights': insights['daily_insights'],
            'logs': insights['logs'],
            'total_triggers': insights['total_triggers'],
            'window': insights['window'],
        }

    def get_insights(self, start_date: str | None = None, end_date: str | None = None) -> dict:
        """获取洞察数据（不包含具体候选 Skill，需要点击后获取）"""
        insights = self._build_daily_insights(start_date=start_date, end_date=end_date)
        action_counter = Counter()
        for action in insights['logs']:
            action_counter[action['action']] += action['hit_count']
        top_actions = [
            {'action': action, 'hit_count': hit_count}
            for action, hit_count in action_counter.most_common(5)
        ]
        preferred_action = None
        if insights['logs']:
            review_keywords = ('评审', '会签', '复核')
            review_candidates = [
                item for item in insights['logs'] if any(keyword in item['action'] for keyword in review_keywords)
            ]
            candidate_pool = review_candidates or insights['logs']
            preferred_action = max(candidate_pool, key=lambda item: item['hit_count'])
        return {
            'success': True,
            'daily_insights': insights['daily_insights'],
            'total_actions': insights['total_actions'],
            'total_triggers': insights['total_triggers'],
            'window': insights['window'],
            'top_actions': top_actions,
            'candidate_skill': self._build_candidate_skill(preferred_action),
        }

    def get_skill_by_action(self, action: str, date: str) -> dict:
        """根据选择的操作和日期获取对应的 Skill"""
        selected_action = {
            'action': action,
            'date': date,
            'hit_count': 10,  # 默认值
            'confidence': 0.85,
            'source_log_ids': [int(date.replace('-', '')) % 100000, (int(date.replace('-', '')) % 100000) + 1],
        }
        return {
            'success': True,
            'candidate_skill': self._build_candidate_skill(selected_action),
        }

    def get_action_detail(self, action: str, date: str) -> dict:
        """返回自我演进详情弹窗所需的 mock 多智能体对话时间线。"""
        timeline = []
        hour = 9
        minute = 0
        for index, agent in enumerate(self.SUB_AGENTS):
            timestamp = f"{date}T{hour + index:02d}:{minute:02d}:00"
            timeline.append({
                'timestamp': timestamp,
                'agent': agent,
                'role': 'agent',
                'content': f'[{agent}] 已接收“{action}”任务，完成上下文检查并输出阶段建议。',
            })
            timeline.append({
                'timestamp': f"{date}T{hour + index:02d}:{(minute + 3) % 60:02d}:00",
                'agent': '业务人员',
                'role': 'user',
                'content': f'已确认 {agent} 反馈，继续推进“{action}”的下一步执行。',
            })
        return {
            'success': True,
            'detail': {
                'date': date,
                'action': action,
                'business_topic': f'{action}全链路协同',
                'timeline': timeline,
            },
        }

    def generate_skill(
        self,
        db,
        title: str,
        description: str,
        tags: list[str],
        source_log_ids: list[int],
        top_action: str,
        hit_count: int,
        confidence: float,
        uploader_id: str,
    ) -> dict:
        return skill_service.generate_skill_from_evolution(
            db=db,
            title=title,
            description=description,
            tags=tags,
            source_log_ids=source_log_ids,
            top_action=top_action,
            hit_count=hit_count,
            confidence=confidence,
            uploader_id=uploader_id,
        )


evolution_service = EvolutionService()
