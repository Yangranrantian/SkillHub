/**
 * 表单验证规则
 */

export const validators = {
  // 必填
  required(message = '此项不能为空') {
    return { required: true, message, trigger: 'blur' }
  },
  
  // 工号
  workId(message = '请输入工号') {
    return { required: true, message, trigger: 'blur' }
  },
  
  // 密码
  password(message = '请输入密码') {
    return { required: true, message, trigger: 'blur' }
  },
  
  // 长度范围
  length(min, max, message) {
    return { 
      min, 
      max, 
      message: message || `长度在 ${min} 到 ${max} 个字符`, 
      trigger: 'blur' 
    }
  },
  
  // 邮箱
  email(message = '请输入正确的邮箱地址') {
    return {
      type: 'email',
      message,
      trigger: 'blur'
    }
  }
}

// 表单验证规则集合
export const rules = {
  login: {
    workId: [validators.required('请输入工号')],
    password: [validators.required('请输入密码')]
  },
  
  register: {
    workId: [validators.required('请输入工号')],
    name: [validators.required('请输入姓名')],
    password: [validators.required('请输入密码')],
    organization: [validators.required('请选择组织')]
  },
  
  skill: {
    title: [validators.required('请输入标题')],
    ownership: [validators.required('请选择归属')],
    businessType: [validators.required('请选择业务类型')]
  }
}
