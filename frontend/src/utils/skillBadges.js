function normalizeOwnership(value) {
  return value === 'personal' ? 'project' : value
}

export function ownershipLabel(value, organizationName = '') {
  const normalizedOwnership = normalizeOwnership(value)
  const normalizedOrganization = (organizationName || '').trim()
  if (normalizedOwnership === 'project' || normalizedOwnership === 'organization') {
    return normalizedOrganization || (normalizedOwnership === 'organization' ? '组织' : '项目')
  }
  if (normalizedOwnership === 'public') return '公共'
  return normalizedOrganization || '组织'
}

export function ownershipClass(value) {
  const normalizedOwnership = normalizeOwnership(value)
  if (normalizedOwnership === 'project') return 'badge--personal'
  if (normalizedOwnership === 'organization') return 'badge--organization'
  if (normalizedOwnership === 'public') return 'badge--public'
  return 'badge--organization'
}

function lifecycleBadge(skill) {
  const normalizedOwnership = normalizeOwnership(skill?.ownership)
  if (normalizedOwnership === 'organization') {
    if (skill?.registration_status === 'registered') return { label: '已注册', className: 'badge--registered' }
    if (skill?.verification_status === 'unverified') return { label: '未验证', className: 'badge--pending' }
    if (skill?.verification_status === 'failed') return { label: '未通过', className: 'badge--failed' }
    return { label: '未注册', className: 'badge--unregistered' }
  }

  if (normalizedOwnership === 'project') {
    if (skill?.registration_status === 'registered') return { label: '已注册', className: 'badge--registered' }
    if (skill?.verification_status === 'unverified') return { label: '未验证', className: 'badge--pending' }
    if (skill?.verification_status === 'failed') return { label: '未通过', className: 'badge--failed' }
    if (skill?.verification_status === 'verified') return { label: '已验证', className: 'badge--verified' }
  }

  return null
}

export function deriveSkillBadges(skill) {
  const badges = [
    {
      key: `ownership-${skill.id}`,
      label: ownershipLabel(skill.ownership, skill.organization_name),
      className: ownershipClass(skill.ownership),
    },
  ]

  if (skill?.project_name) {
    badges.push({
      key: `project-${skill.id}`,
      label: skill.project_name,
      className: 'badge--project',
    })
  }

  const statusBadge = lifecycleBadge(skill)
  if (statusBadge) {
    badges.push({
      key: `status-${skill.id}`,
      label: statusBadge.label,
      className: statusBadge.className,
    })
  }

  if (skill?.business_type) {
    badges.push({
      key: `business-${skill.id}`,
      label: skill.business_type,
      className: 'badge--business badge--business-pill',
    })
  }

  return badges
}
