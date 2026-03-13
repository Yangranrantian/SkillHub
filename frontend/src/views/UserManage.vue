<template>
  <div class="page-shell user-manage-container">
    <section class="page-header">
      <div class="page-header__copy">
        <p class="eyebrow">Member Governance</p>
        <h2>用户管理</h2>
        <p class="page-subtitle">管理用户身份、组织归属与项目权限。</p>
      </div>
      <div class="page-header__stats">
        <div class="stat-chip">
          <span>全部用户</span>
          <strong>{{ users.length }}</strong>
        </div>
        <div class="stat-chip">
          <span>组织数量</span>
          <strong>{{ organizationUnits.length }}</strong>
        </div>
        <div class="stat-chip">
          <span>项目数量</span>
          <strong>{{ organizations.length }}</strong>
        </div>
        <div class="stat-chip">
          <span>当前勾选</span>
          <strong>{{ selectedWorkIds.length }}</strong>
        </div>
      </div>
    </section>

    <div class="page-panel user-manage-panel">
      <div class="workspace-header">
        <div>
          <p class="panel-kicker">Member Console</p>
          <h2>成员、组织与项目编排</h2>
          <p>超级管理员可维护组织与项目；用户归属组织后默认拥有该组织下全部项目权限。</p>
        </div>
        <el-button class="ops-btn ops-btn--primary workspace-add-btn" @click="showAddDialog">
          <el-icon><Plus /></el-icon>
          添加用户
        </el-button>
      </div>

      <div class="batch-toolbar">
        <div v-if="userStore.isSuperAdmin" class="ops-group">
          <div class="ops-group__title">组织管理</div>
          <div class="ops-row">
            <el-input
              v-model="newOrganizationUnit"
              placeholder="输入组织名称"
              clearable
              class="ops-field ops-field--sm"
              @keyup.enter="submitAddOrganizationUnit"
            />
            <el-button
              class="ops-btn ops-btn--primary"
              :loading="creatingOrganizationUnit"
              :disabled="!newOrganizationUnit.trim()"
              @click="submitAddOrganizationUnit"
            >
              添加组织
            </el-button>
            <el-select
              v-model="targetOrganizationUnit"
              placeholder="选择要删除的组织"
              clearable
              filterable
              class="ops-field ops-field--md"
            >
              <el-option
                v-for="unit in organizationUnits"
                :key="unit"
                :label="unit"
                :value="unit"
              />
            </el-select>
            <el-button
              class="ops-btn ops-btn--danger"
              :disabled="!targetOrganizationUnit"
              :loading="deletingOrganizationUnit"
              @click="submitDeleteOrganizationUnit"
            >
              删除组织
            </el-button>
          </div>
        </div>

        <div v-if="userStore.isAdmin" class="ops-group">
          <div class="ops-group__title">项目管理</div>
          <div class="ops-row">
            <el-select
              v-if="userStore.isSuperAdmin"
              v-model="projectBelongOrganization"
              placeholder="项目所属组织"
              clearable
              filterable
              class="ops-field ops-field--md"
            >
              <el-option
                v-for="unit in organizationUnits"
                :key="unit"
                :label="unit"
                :value="unit"
              />
            </el-select>
            <el-input
              v-model="newOrganization"
              placeholder="输入项目名称"
              clearable
              class="ops-field ops-field--sm"
              @keyup.enter="submitAddOrganization"
            />
            <el-button
              class="ops-btn ops-btn--primary"
              :loading="creatingOrganization"
              :disabled="!newOrganization.trim()"
              @click="submitAddOrganization"
            >
              添加项目
            </el-button>
            <el-select
              v-model="targetOrganization"
              placeholder="选择要删除的项目"
              clearable
              filterable
              allow-create
              default-first-option
              class="ops-field ops-field--md"
            >
              <el-option
                v-for="project in organizations"
                :key="project"
                :label="project"
                :value="project"
              />
            </el-select>
            <el-button
              v-if="userStore.isSuperAdmin"
              class="ops-btn ops-btn--danger"
              :disabled="!targetOrganization"
              :loading="deletingOrganization"
              @click="submitDeleteOrganization"
            >
              删除项目
            </el-button>
          </div>
        </div>

        <div class="ops-group ops-group--batch">
          <div class="ops-group__title">批量编排</div>
          <div class="ops-row ops-row--batch">
            <span class="batch-tip">已选择 {{ selectedWorkIds.length }} 个用户</span>
            <el-button
              class="ops-btn ops-btn--primary"
              :disabled="selectedWorkIds.length === 0"
              :loading="batchSubmitting"
              @click="openBatchAddDialog"
            >
              批量添加到组织/项目
            </el-button>
          </div>
        </div>
      </div>

      <div class="table-shell">
        <TableSkeleton
          v-if="loading"
          :columns="tableSkeletonColumns"
          :rows="5"
          :min-width="1530"
        />
        <el-table
          v-else
          ref="tableRef"
          class="member-table"
          :data="users"
          :fit="false"
          table-layout="fixed"
          row-key="work_id"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="52" />
          <el-table-column prop="work_id" label="工号" width="140" />
          <el-table-column prop="name" label="姓名" width="140" />
          <el-table-column prop="role" label="角色" width="140">
            <template #default="{ row }">
              <el-tag :type="getRoleTagType(row.role)">
                {{ getRoleText(row.role) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="organizations" label="所属组织" width="220">
            <template #default="{ row }">
              <template v-if="row.organizations && row.organizations.length > 0">
                <div class="tag-group">
                  <el-tag
                    v-for="unit in row.organizations"
                    :key="unit"
                    class="org-tag"
                    type="info"
                  >
                    {{ unit }}
                  </el-tag>
                </div>
              </template>
              <span v-else>{{ row.organization_name || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="projects" label="所属项目" width="260">
            <template #default="{ row }">
              <template v-if="row.projects && row.projects.length > 0">
                <div class="tag-group">
                  <el-tag
                    v-for="project in row.projects"
                    :key="project"
                    :closable="row.role !== 'super_admin'"
                    class="org-tag"
                    @close="handleRemoveOrganization(row.work_id, project)"
                  >
                    {{ project }}
                  </el-tag>
                </div>
              </template>
              <span v-else style="color: var(--color-text-sub)">-</span>
            </template>
          </el-table-column>
          <el-table-column prop="created_at" label="注册时间" width="220" class-name="col-created-at">
            <template #default="{ row }">
              {{ formatDate(row.created_at) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="360" class-name="col-actions">
            <template #default="{ row }">
              <div class="table-actions">
                <el-button
                  v-if="row.role !== 'super_admin'"
                  class="table-op-btn"
                  size="small"
                  @click="handleEditOrganization(row)"
                >
                  修改组织
                </el-button>
                <el-button
                  v-if="row.role !== 'super_admin'"
                  class="table-op-btn"
                  size="small"
                  @click="handleEditRole(row)"
                >
                  修改角色
                </el-button>
                <el-button
                  v-if="row.role !== 'super_admin'"
                  class="table-op-btn table-op-btn--danger"
                  size="small"
                  @click="handleDelete(row)"
                >
                  删除
                </el-button>
              </div>
            </template>
          </el-table-column>
          <template #empty>
            <div class="table-empty-state">暂无用户数据</div>
          </template>
        </el-table>
      </div>
    </div>
    
    <el-dialog v-model="addDialogVisible" title="添加用户" width="500px">
      <el-form :model="addForm" :rules="rules" ref="formRef" label-width="80px">
        <el-form-item label="工号" prop="workId">
          <el-input v-model="addForm.workId" placeholder="请输入工号" />
        </el-form-item>
        <el-form-item label="姓名" prop="name">
          <el-input v-model="addForm.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="addForm.password" type="password" placeholder="请输入密码" />
        </el-form-item>
        <el-form-item label="角色" prop="role">
          <el-select v-model="addForm.role" placeholder="请选择角色" style="width: 100%">
            <el-option label="普通用户" value="normal" />
            <el-option label="组织管理员" value="org_admin" />
          </el-select>
        </el-form-item>
        <el-form-item label="组织" prop="organizationName">
          <el-select
            v-model="addForm.organizationName"
            placeholder="请选择组织"
            style="width: 100%"
            filterable
            :disabled="userStore.isOrgAdmin"
          >
            <el-option
              v-for="unit in organizationUnits"
              :key="unit"
              :label="unit"
              :value="unit"
            />
          </el-select>
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="addDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAdd" :loading="submitting">确定</el-button>
      </template>
    </el-dialog>
    
    <el-dialog v-model="editDialogVisible" title="编辑成员" width="460px">
      <el-form label-width="80px">
        <el-form-item label="工号">
          <el-input :value="editUser?.work_id" disabled />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input :value="editUser?.name" disabled />
        </el-form-item>
        <el-form-item label="所属组织">
          <el-select
            v-model="editOrganizationName"
            placeholder="请选择组织"
            style="width: 100%"
            filterable
            :disabled="!userStore.isSuperAdmin"
          >
            <el-option
              v-for="unit in organizationUnits"
              :key="unit"
              :label="unit"
              :value="unit"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="新角色">
          <el-select
            v-model="newRole"
            placeholder="请选择角色"
            style="width: 100%"
            :disabled="!userStore.isSuperAdmin"
          >
            <el-option label="普通用户" value="normal" />
            <el-option label="组织管理员" value="org_admin" />
          </el-select>
        </el-form-item>
      </el-form>
      
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitEditRole" :loading="submitting">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="batchAddDialogVisible" title="批量添加" width="560px">
      <el-form label-width="90px">
        <el-form-item label="组织（多选）">
          <el-select
            v-model="batchAddForm.organizationNames"
            multiple
            collapse-tags
            filterable
            clearable
            placeholder="请选择组织"
            style="width: 100%"
            :disabled="userStore.isOrgAdmin"
            @change="handleBatchOrganizationChange"
          >
            <el-option
              v-for="unit in organizationUnits"
              :key="unit"
              :label="unit"
              :value="unit"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="项目（多选）">
          <el-select
            v-model="batchAddForm.projectNames"
            multiple
            collapse-tags
            filterable
            clearable
            placeholder="请选择项目"
            style="width: 100%"
          >
            <el-option
              v-for="project in batchProjectOptions"
              :key="project"
              :label="project"
              :value="project"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="batchAddDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="batchSubmitting" @click="submitBatchAdd">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import axios from 'axios'
import { useUserStore } from '../stores/user'
import TableSkeleton from '../components/common/TableSkeleton.vue'

const userStore = useUserStore()
const users = ref([])
const tableSkeletonColumns = ['52px', '160px', '160px', '150px', '250px', '320px', '250px', '420px']
const organizationUnits = ref([])
const organizations = ref([])
const loading = ref(false)
const addDialogVisible = ref(false)
const editDialogVisible = ref(false)
const editUser = ref(null)
const newRole = ref('')
const editOrganizationName = ref('')
const submitting = ref(false)
const batchSubmitting = ref(false)
const batchAddDialogVisible = ref(false)
const formRef = ref()
const tableRef = ref()
const selectedWorkIds = ref([])
const targetOrganization = ref('')
const targetOrganizationUnit = ref('')
const newOrganization = ref('')
const newOrganizationUnit = ref('')
const projectBelongOrganization = ref('')
const creatingOrganizationUnit = ref(false)
const deletingOrganizationUnit = ref(false)
const creatingOrganization = ref(false)
const deletingOrganization = ref(false)
const batchProjectOptions = ref([])
const batchAddForm = ref({
  organizationNames: [],
  projectNames: []
})

const addForm = ref({
  workId: '',
  name: '',
  password: '',
  role: 'normal',
  organizationName: ''
})

const rules = {
  workId: [{ required: true, message: '请输入工号', trigger: 'blur' }],
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度至少6位', trigger: 'blur' }
  ],
  role: [{ required: true, message: '请选择角色', trigger: 'change' }],
  organizationName: [{ required: true, message: '请选择组织', trigger: 'change' }]
}

const loadUsers = async () => {
  loading.value = true
  try {
    const response = await axios.get('/api/auth/users')
    users.value = response.data.users || []
    await nextTick()
    tableRef.value?.setScrollLeft?.(0)
  } catch (error) {
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '加载用户列表失败')
  } finally {
    loading.value = false
  }
}

const loadOrganizations = async () => {
  try {
    const params = {}
    if (userStore.isOrgAdmin && userStore.organizationName) {
      params.organization_name = userStore.organizationName
    }
    const response = await axios.get('/api/auth/projects', { params })
    organizations.value = response.data.organizations || []
  } catch (error) {
    organizations.value = []
  }
}

const ensureOrgAdminProfile = async () => {
  if (!userStore.isOrgAdmin || userStore.organizationName) return
  try {
    const response = await axios.get('/api/auth/me')
    userStore.organizationName = response.data.organization_name || ''
  } catch (error) {
    userStore.organizationName = ''
  }
}

const loadOrganizationUnits = async () => {
  try {
    const response = await axios.get('/api/auth/organization-units')
    const units = response.data.organization_units || []
    if (userStore.isOrgAdmin && userStore.organizationName) {
      organizationUnits.value = units.filter((item) => item === userStore.organizationName)
    } else {
      organizationUnits.value = units
    }
  } catch (error) {
    organizationUnits.value = userStore.organizationName ? [userStore.organizationName] : []
  }
}

const getRoleTagType = (role) => {
  if (role === 'super_admin') return 'danger'
  if (role === 'org_admin') return 'warning'
  return 'info'
}

const getRoleText = (role) => {
  if (role === 'super_admin') return '超级管理员'
  if (role === 'org_admin') return '组织管理员'
  return '普通用户'
}

const formatDate = (dateStr) => {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  return date.toLocaleDateString('zh-CN') + ' ' + date.toLocaleTimeString('zh-CN')
}

const showAddDialog = () => {
  addForm.value = {
    workId: '',
    name: '',
    password: '',
    role: 'normal',
    organizationName: userStore.isOrgAdmin ? (userStore.organizationName || '') : ''
  }
  addDialogVisible.value = true
}

const handleSelectionChange = (rows) => {
  selectedWorkIds.value = (rows || []).map(item => item.work_id)
}

const submitAdd = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  
  submitting.value = true
  try {
    const response = await axios.post('/api/auth/register', {
      work_id: addForm.value.workId,
      name: addForm.value.name,
      password: addForm.value.password,
      role: addForm.value.role,
      organization_name: addForm.value.organizationName
    })
    
    if (response.data.success) {
      ElMessage.success('添加成功')
      addDialogVisible.value = false
      loadUsers()
    } else {
      ElMessage.error(response.data.message || '添加失败')
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.message || '添加失败')
  } finally {
    submitting.value = false
  }
}

const handleEditRole = (user) => {
  editUser.value = user
  newRole.value = user.role
  editOrganizationName.value = user.organization_name || ''
  editDialogVisible.value = true
}

const handleEditOrganization = (user) => {
  editUser.value = user
  newRole.value = user.role
  editOrganizationName.value = user.organization_name || ''
  editDialogVisible.value = true
}

const submitEditRole = async () => {
  if (!editUser.value) {
    ElMessage.warning('请选择用户')
    return
  }
  if (!newRole.value) {
    newRole.value = editUser.value.role
  }
  if (userStore.isSuperAdmin && !editOrganizationName.value) {
    ElMessage.warning('请选择所属组织')
    return
  }
  
  submitting.value = true
  try {
    const formData = new FormData()
    formData.append('role', newRole.value)
    if (editOrganizationName.value) {
      formData.append('organization_name', editOrganizationName.value)
    }
    const response = await axios.put(`/api/auth/users/${editUser.value.work_id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    
    if (response.data.success) {
      ElMessage.success('修改成功')
      editDialogVisible.value = false
      loadUsers()
    } else {
      ElMessage.error(response.data.message || '修改失败')
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '修改失败')
  } finally {
    submitting.value = false
  }
}

const handleDelete = async (user) => {
  try {
    await ElMessageBox.confirm(`确定要删除用户 ${user.name} 吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    await axios.delete(`/api/auth/users/${user.work_id}`)
    ElMessage.success('删除成功')
    loadUsers()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '删除失败')
    }
  }
}

const openBatchAddDialog = async () => {
  if (selectedWorkIds.value.length === 0) {
    ElMessage.warning('请先勾选用户')
    return
  }

  batchAddForm.value = {
    organizationNames: userStore.isOrgAdmin && userStore.organizationName ? [userStore.organizationName] : [],
    projectNames: []
  }
  await syncBatchProjectOptions()
  batchAddDialogVisible.value = true
}

const handleBatchOrganizationChange = async () => {
  await syncBatchProjectOptions()
}

const syncBatchProjectOptions = async () => {
  const orgNames = batchAddForm.value.organizationNames || []
  if (!orgNames.length) {
    batchProjectOptions.value = [...organizations.value]
    return
  }

  try {
    const responses = await Promise.all(
      orgNames.map((organizationName) =>
        axios.get('/api/auth/projects', { params: { organization_name: organizationName } }),
      ),
    )
    const merged = []
    responses.forEach((resp) => {
      ;(resp.data.organizations || []).forEach((projectName) => {
        if (!merged.includes(projectName)) merged.push(projectName)
      })
    })
    batchProjectOptions.value = merged
  } catch (error) {
    batchProjectOptions.value = [...organizations.value]
  }
}

const submitBatchAdd = async () => {
  if (selectedWorkIds.value.length === 0) {
    ElMessage.warning('请先勾选用户')
    return
  }
  if (
    (!batchAddForm.value.organizationNames || batchAddForm.value.organizationNames.length === 0) &&
    (!batchAddForm.value.projectNames || batchAddForm.value.projectNames.length === 0)
  ) {
    ElMessage.warning('请至少选择一个组织或项目')
    return
  }

  batchSubmitting.value = true
  try {
    const response = await axios.post('/api/users/batch-add', {
      work_ids: selectedWorkIds.value,
      organization_names: batchAddForm.value.organizationNames || [],
      project_names: batchAddForm.value.projectNames || [],
    })
    ElMessage.success(response.data.message || '批量添加成功')
    batchAddDialogVisible.value = false
    await Promise.all([loadUsers(), loadOrganizationUnits(), loadOrganizations()])
    selectedWorkIds.value = []
    tableRef.value?.clearSelection()
  } catch (error) {
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '批量添加失败')
  } finally {
    batchSubmitting.value = false
  }
}

const submitAddOrganization = async () => {
  const organization = newOrganization.value.trim()
  if (!organization) {
    ElMessage.warning('请输入项目名称')
    return
  }

  const organizationName = userStore.isOrgAdmin ? (userStore.organizationName || '') : (projectBelongOrganization.value || '').trim()
  if (!organizationName) {
    ElMessage.warning('请先选择项目所属组织')
    return
  }

  creatingOrganization.value = true
  try {
    const response = await axios.post('/api/users/organizations', {
      organization,
      organization_name: organizationName
    })
    ElMessage.success(response.data.message || '项目添加成功')
    newOrganization.value = ''
    if (!userStore.isOrgAdmin) {
      projectBelongOrganization.value = organizationName
    }
    await loadOrganizations()
  } catch (error) {
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '项目添加失败')
  } finally {
    creatingOrganization.value = false
  }
}

const submitAddOrganizationUnit = async () => {
  const organizationName = newOrganizationUnit.value.trim()
  if (!organizationName) {
    ElMessage.warning('请输入组织名称')
    return
  }

  creatingOrganizationUnit.value = true
  try {
    const response = await axios.post('/api/users/organization-units', {
      organization_name: organizationName
    })
    ElMessage.success(response.data.message || '组织添加成功')
    newOrganizationUnit.value = ''
    projectBelongOrganization.value = organizationName
    await Promise.all([loadOrganizationUnits(), loadOrganizations()])
  } catch (error) {
    ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '组织添加失败')
  } finally {
    creatingOrganizationUnit.value = false
  }
}

const submitDeleteOrganizationUnit = async () => {
  const organizationName = targetOrganizationUnit.value?.trim()
  if (!organizationName) {
    ElMessage.warning('请先选择要删除的组织')
    return
  }

  try {
    const { value } = await ElMessageBox.prompt(
      `将删除组织【${organizationName}】。请输入“确认删除”继续操作`,
      '二次确认',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        inputPlaceholder: '请输入“确认删除”',
        inputPattern: /^确认删除$/,
        inputErrorMessage: '请输入“确认删除”',
        type: 'warning',
      },
    )

    deletingOrganizationUnit.value = true
    const response = await axios.delete('/api/users/organization-units', {
      data: {
        organization_name: organizationName,
        confirmation_text: value,
      },
    })
    ElMessage.success(response.data.message || '组织删除成功')
    targetOrganizationUnit.value = ''
    await Promise.all([loadOrganizationUnits(), loadOrganizations(), loadUsers()])
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '组织删除失败')
    }
  } finally {
    deletingOrganizationUnit.value = false
  }
}

const submitDeleteOrganization = async () => {
  const organization = targetOrganization.value?.trim()
  if (!organization) {
    ElMessage.warning('请先选择要删除的项目')
    return
  }

  try {
    const { value } = await ElMessageBox.prompt(
      `将删除项目【${organization}】。请输入“确认删除”继续操作`,
      '二次确认',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        inputPlaceholder: '请输入“确认删除”',
        inputPattern: /^确认删除$/,
        inputErrorMessage: '请输入“确认删除”',
        type: 'warning'
      }
    )

    deletingOrganization.value = true
    const response = await axios.delete('/api/users/organizations', {
      data: {
        organization,
        confirmation_text: value
      }
    })
    ElMessage.success(response.data.message || '项目删除成功')
    targetOrganization.value = ''
    await Promise.all([loadOrganizations(), loadUsers()])
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '项目删除失败')
    }
  } finally {
    deletingOrganization.value = false
  }
}

const handleRemoveOrganization = async (workId, org) => {
  try {
    await ElMessageBox.confirm(
      `确定要将用户 ${workId} 从项目【${org}】中移除吗？`,
      '提示',
      { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
    )
    await axios.post('/api/users/remove-organization', {
      work_id: workId,
      organization: org
    })
    ElMessage.success('移除成功')
    loadUsers()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.detail || error.response?.data?.message || '移除失败')
    }
  }
}

onMounted(() => {
  ensureOrgAdminProfile().finally(() => {
    loadUsers()
    loadOrganizationUnits()
    loadOrganizations()
  })
})
</script>

<style scoped>
.user-manage-container {
  display: grid;
  gap: 18px;
}

.page-shell {
  width: 100%;
}

.page-panel {
  position: relative;
  overflow: hidden;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
}

.page-panel::before {
  display: none;
}

.user-manage-panel > * {
  position: relative;
  z-index: 1;
}

.page-header {
  padding: 18px 22px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-panel);
  box-shadow: var(--shadow-soft);
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) auto;
  align-items: start;
  gap: 20px;
}

.page-header__copy,
.page-header__stats,
.workspace-header,
.batch-toolbar,
.table-shell {
  position: relative;
  z-index: 1;
}

.page-header__copy {
  display: grid;
  gap: 20px;
  max-width: 700px;
}

.eyebrow {
  margin: 0 0 10px;
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.16em;
}

.page-header__copy h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-primary);
  line-height: 1.08;
}

.page-subtitle {
  margin: 8px 0 0;
  max-width: 700px;
  color: var(--color-text-sub);
  line-height: 1.6;
}

.page-header__stats {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: stretch;
}

.stat-chip {
  padding: 12px;
  border-radius: 16px;
  border: 1px solid var(--color-border);
  background: var(--color-panel-strong);
  color: var(--color-text-sub);
  min-width: 102px;
  text-align: center;
}

.stat-chip span {
  font-size: 11px;
  color: var(--color-text-sub);
}

.stat-chip strong {
  display: block;
  margin-top: 6px;
  color: var(--color-primary);
  font-size: 22px;
  font-family: var(--font-display);
  font-weight: 750;
}

.workspace-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-kicker {
  margin: 0 0 8px;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 11px;
}

.workspace-header h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  letter-spacing: -0.02em;
  color: var(--color-primary);
}

.workspace-header p:last-child {
  margin: 6px 0 0;
  color: var(--color-text-sub);
  line-height: 1.55;
}

.workspace-add-btn {
  min-height: 34px;
  padding: 0 12px;
  border-radius: 10px;
}

.batch-toolbar {
  display: grid;
  gap: 10px;
  margin-bottom: 14px;
  padding: 10px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-panel-strong);
}

.ops-group {
  display: grid;
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-panel);
}

.ops-group__title {
  font-size: 12px;
  font-weight: 700;
  color: var(--color-text-sub);
  letter-spacing: 0.06em;
}

.ops-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.ops-row--batch {
  justify-content: flex-end;
}

.ops-field {
  min-width: 0;
}

.ops-field--sm {
  width: 160px;
}

.ops-field--md {
  width: 190px;
}

.ops-btn {
  min-height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--btn-secondary-border);
  background: var(--btn-secondary-bg);
  color: var(--btn-secondary-text);
  font-weight: 700;
}

.ops-btn:hover {
  border-color: var(--color-border-strong);
  background: var(--btn-secondary-bg-hover);
}

.ops-btn--primary {
  border-color: var(--btn-primary-border);
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
}

.ops-btn--primary:hover {
  border-color: var(--btn-primary-border);
  background: var(--btn-primary-bg-hover);
}

.ops-btn--danger {
  border-color: var(--btn-danger-border);
  background: var(--btn-danger-bg);
  color: var(--btn-danger-text);
}

.ops-btn--danger:hover {
  border-color: var(--btn-danger-border);
  background: var(--btn-danger-bg-hover);
}

.batch-tip {
  color: var(--color-text-sub);
  font-size: 13px;
}

.org-tag {
  margin: 0;
}

.table-shell {
  padding: 6px 0 8px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-panel);
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
}

:deep(.member-table .el-scrollbar__wrap) {
  overflow-x: hidden !important;
  overflow-y: hidden !important;
}

:deep(.member-table .el-scrollbar__bar.is-horizontal) {
  display: none !important;
}

.table-shell::-webkit-scrollbar {
  height: 10px;
}

.table-shell::-webkit-scrollbar-track {
  background: var(--color-bg-sub);
  border-radius: 999px;
}

.table-shell::-webkit-scrollbar-thumb {
  background: var(--color-border-strong);
  border-radius: 999px;
}

.table-shell::-webkit-scrollbar-thumb:hover {
  background: var(--color-text-sub);
}

.table-empty-state {
  padding: 24px 10px;
  text-align: center;
  color: var(--color-text-sub);
  font-size: 13px;
}

.table-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(92px, 1fr));
  gap: 6px;
  align-items: stretch;
  width: 100%;
}

.tag-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.tag-group :deep(.el-tag),
.table-actions :deep(.el-button) {
  margin: 0 !important;
}

.table-actions :deep(.el-button) {
  width: 100%;
  min-width: 0;
  min-height: 30px;
  border-radius: 8px;
  border-color: var(--btn-secondary-border);
  background: var(--btn-secondary-bg);
  color: var(--btn-secondary-text);
}

.table-op-btn:hover {
  background: var(--btn-secondary-bg-hover);
  border-color: var(--btn-secondary-border);
}

.table-op-btn--danger {
  border-color: var(--btn-danger-border) !important;
  background: var(--btn-danger-bg) !important;
  color: var(--btn-danger-text) !important;
}

.table-op-btn--danger:hover {
  border-color: var(--btn-danger-border) !important;
  background: var(--btn-danger-bg-hover) !important;
}

/* Glass & Theme overrides for Element Plus */
/* Table Styles */
:deep(.el-table) {
  background-color: transparent;
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: transparent;
  --el-table-header-bg-color: var(--color-panel-strong);
  --el-table-row-hover-bg-color: var(--color-bg-sub);
  --el-table-border-color: var(--color-border);
  --el-table-text-color: var(--color-text-main);
  --el-table-header-text-color: var(--color-text-sub);
  border-radius: 12px;
}

:deep(.member-table) {
  width: 1530px !important;
  min-width: 1530px;
}

:deep(.member-table th.el-table__cell),
:deep(.member-table td.el-table__cell) {
  padding: 10px 12px;
}

:deep(.member-table .cell) {
  white-space: normal;
  word-break: break-word;
  line-height: 1.45;
  font-size: 13px;
}

:deep(.member-table .col-created-at .cell) {
  white-space: nowrap;
}

:deep(.member-table .col-actions .cell) {
  overflow: visible;
  min-width: 336px;
  padding-right: 0;
}

:deep(.el-table th.el-table__cell) {
  background-color: var(--el-table-header-bg-color);
  border-bottom: 1px solid var(--color-border);
}

:deep(.el-table td.el-table__cell) {
  border-bottom: 1px solid var(--color-border);
}

:deep(.el-table__inner-wrapper::before) {
  background-color: var(--color-border);
}

/* Dialog Styles */
:deep(.el-dialog) {
  background: var(--color-panel);
  border: 1px solid var(--color-border);
  --el-dialog-bg-color: var(--color-panel);
}

:deep(.el-dialog__title) {
  color: var(--color-text-main);
}

:deep(.el-dialog__body) {
  color: var(--color-text-main);
}

/* Input Styles inside Dialog/Table */
:deep(.el-input__wrapper), 
:deep(.el-select__wrapper) {
  background-color: var(--color-panel) !important;
  box-shadow: 0 0 0 1px var(--color-border) inset !important;
}

:deep(.el-input__inner) {
  color: var(--color-text-main) !important;
}

:deep(.el-form-item__label) {
  color: var(--color-text-main);
}

@media (max-width: 980px) {
  .page-header,
  .workspace-header {
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .page-header {
    padding: 22px;
  }

  .page-header__stats {
    justify-content: flex-start;
  }

  .batch-tip {
    margin-left: 0;
  }

  .ops-row--batch {
    justify-content: flex-start;
  }
}
</style>
