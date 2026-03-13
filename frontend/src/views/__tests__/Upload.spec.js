import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Upload from '../Upload.vue'
import { skillApi } from '@/api/skill'

const { push, messageSuccess, messageWarning, messageError } = vi.hoisted(() => ({
  push: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  messageError: vi.fn(),
}))

vi.mock('@/api/skill', () => ({
  skillApi: {
    parseZip: vi.fn(),
    createSkill: vi.fn(),
  },
}))

vi.mock('@/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    getCurrentUser: vi.fn(),
    getUsers: vi.fn(),
    getProjects: vi.fn(),
    getOrganizationUnits: vi.fn(),
    getPublicProjects: vi.fn(),
    getPublicOrganizationUnits: vi.fn(),
    createProject: vi.fn(),
    createOrganizationUnit: vi.fn(),
    deleteProject: vi.fn(),
    deleteOrganizationUnit: vi.fn(),
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: messageSuccess,
    warning: messageWarning,
    error: messageError,
  },
}))

const ElFormStub = {
  props: ['model', 'rules', 'labelPosition'],
  template: '<form class="el-form-stub"><slot /></form>',
}

const ElFormItemStub = {
  props: ['label', 'prop'],
  template: `
    <div class="el-form-item-stub">
      <label class="el-form-item__label">{{ label }}</label>
      <div class="el-form-item__content"><slot /></div>
    </div>
  `,
}

const ElInputStub = {
  props: ['modelValue', 'type', 'rows', 'placeholder'],
  emits: ['update:modelValue'],
  template: `
    <textarea
      v-if="type === 'textarea'"
      class="el-input-stub"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
    <input
      v-else
      class="el-input-stub"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
    />
  `,
}

const ElSelectStub = {
  props: ['modelValue', 'placeholder', 'multiple', 'filterable', 'allowCreate', 'defaultFirstOption', 'loading', 'disabled'],
  emits: ['update:modelValue', 'change'],
  template: '<div class="el-select-stub"><slot /></div>',
}

const ElOptionStub = {
  props: ['label', 'value'],
  template: '<option class="el-option-stub"><slot>{{ label }}</slot></option>',
}

function setUserContext() {
  window.localStorage.setItem('skillhub_userId', 'u1001')
  window.localStorage.setItem('skillhub_userName', 'tester')
  window.localStorage.setItem('skillhub_userRole', 'normal')
  window.localStorage.setItem('skillhub_organizationName', 'org-a')
  window.localStorage.setItem('skillhub_userProjects', JSON.stringify(['project-a']))
  window.localStorage.setItem('skillhub_token', 'token')
}

async function mountUpload() {
  setUserContext()

  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(Upload, {
    global: {
      plugins: [pinia],
      stubs: {
        ElForm: ElFormStub,
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
        ElSelect: ElSelectStub,
        ElOption: ElOptionStub,
      },
    },
  })

  await flushPromises()
  return wrapper
}

async function selectZipFile(wrapper, fileName = 'demo.zip') {
  const file = new File(['zip-data'], fileName, { type: 'application/zip' })
  const input = wrapper.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [file],
  })
  await input.trigger('change')
  await flushPromises()
  return file
}

describe('Upload ZIP preprocess action', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    skillApi.parseZip.mockReset()
    skillApi.createSkill.mockReset()
  })

  it('renders a zip preprocess row with the preprocess button beside the file chooser', async () => {
    const wrapper = await mountUpload()

    expect(wrapper.find('.zip-action-row').exists()).toBe(true)
    expect(wrapper.find('.zip-action-row .btn-secondary').text()).toBe('\u8bc6\u522b\u5e76\u586b\u5145')
    expect(wrapper.find('.step-actions .btn-secondary').exists()).toBe(false)
  })

  it('disables the preprocess button until a zip file is selected', async () => {
    const wrapper = await mountUpload()

    expect(wrapper.find('.zip-preprocess-btn').attributes('disabled')).toBeDefined()
  })

  it('fills only empty fields after zip preprocessing succeeds', async () => {
    skillApi.parseZip.mockResolvedValue({
      success: true,
      data: { name: 'Parsed Skill', description: 'Parsed description', tags: ['tag-a'] },
    })

    const wrapper = await mountUpload()
    await selectZipFile(wrapper)

    wrapper.vm.form.title = ''
    wrapper.vm.form.description = 'User description'
    wrapper.vm.form.tags = []

    await wrapper.find('.zip-preprocess-btn').trigger('click')
    await flushPromises()

    expect(wrapper.vm.form.title).toBe('Parsed Skill')
    expect(wrapper.vm.form.description).toBe('User description')
    expect(wrapper.vm.form.tags).toEqual(['tag-a'])
    expect(messageSuccess).toHaveBeenCalled()
  })
})
