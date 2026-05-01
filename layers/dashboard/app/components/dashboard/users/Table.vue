<script setup lang="ts">
import type { Role, User } from '#shared/schemas/user'
import { ShieldAlert } from 'lucide-vue-next'
import { toast } from 'vue-sonner'

interface UsersResponse {
  users: User[]
}

const { user: currentUser, isAdmin } = useCurrentUser()

const users = ref<User[]>([])
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await useAPI<UsersResponse>('/api/users')
    users.value = res.users.sort((a, b) => a.email.localeCompare(b.email))
  }
  catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
  finally {
    loading.value = false
  }
}

async function updateUser(oid: string, body: { role?: Role, active?: boolean }) {
  try {
    const res = await useAPI<{ user: User }>(`/api/users/${oid}`, {
      method: 'PATCH',
      body,
    })
    const idx = users.value.findIndex(u => u.oid === oid)
    if (idx !== -1)
      users.value[idx] = res.user
    toast.success('User updated')
  }
  catch (e) {
    toast.error('Update failed', {
      description: e instanceof Error ? e.message : String(e),
    })
    await load()
  }
}

function formatDate(ts?: number) {
  if (!ts)
    return '—'
  return new Date(ts * 1000).toLocaleString()
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-xl font-semibold">
          Users
        </h2>
        <p class="text-sm text-muted-foreground">
          Manage user access and roles
        </p>
      </div>
    </div>

    <Alert v-if="!isAdmin" variant="destructive">
      <ShieldAlert class="h-4 w-4" />
      <AlertTitle>Admin only</AlertTitle>
      <AlertDescription>
        You need the admin role to view this page.
      </AlertDescription>
    </Alert>

    <Alert v-else-if="error" variant="destructive">
      <AlertTitle>Failed to load users</AlertTitle>
      <AlertDescription>{{ error }}</AlertDescription>
    </Alert>

    <Card v-else>
      <CardContent class="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Active</TableHead>
              <TableHead>Last login</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-if="loading">
              <TableCell colspan="5" class="text-center text-muted-foreground">
                Loading…
              </TableCell>
            </TableRow>
            <TableRow v-else-if="users.length === 0">
              <TableCell colspan="5" class="text-center text-muted-foreground">
                No users yet
              </TableCell>
            </TableRow>
            <TableRow v-for="u in users" v-else :key="u.oid">
              <TableCell class="font-medium">
                {{ u.email }}
              </TableCell>
              <TableCell>{{ u.name || '—' }}</TableCell>
              <TableCell>
                <Select
                  :model-value="u.role"
                  :disabled="u.oid === currentUser?.oid"
                  @update:model-value="(v) => updateUser(u.oid, { role: v as Role })"
                >
                  <SelectTrigger class="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">
                      User
                    </SelectItem>
                    <SelectItem value="admin">
                      Admin
                    </SelectItem>
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Switch
                  :model-value="u.active"
                  :disabled="u.oid === currentUser?.oid"
                  @update:model-value="(v) => updateUser(u.oid, { active: v })"
                />
              </TableCell>
              <TableCell class="text-muted-foreground">
                {{ formatDate(u.lastLoginAt) }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  </div>
</template>
