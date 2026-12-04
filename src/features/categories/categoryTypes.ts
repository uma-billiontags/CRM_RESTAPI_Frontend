export type CategoryField = {
  name: string
  label: string
  kind: 'select' | 'boolean' | 'date' | 'datetime' | 'file' | 'textarea' | 'number' | 'text'
  required: boolean
  read_only: boolean
  nullable: boolean
  max_length: number | null
  choices: { value: string | number; label: string }[]
  default: string | number | boolean | null
  related_resource: string | null
  upload_to: string | null
}

export type CategoryResource = {
  slug: string
  label: string
  endpoint: string
  model: string
  columns: string[]
  fields: CategoryField[]
  filters: string[]
  search_fields: string[]
  can_view: boolean
  can_add: boolean
  can_change: boolean
  can_delete: boolean
  delete_locked: boolean
  parent: string | null
  parent_field: string | null
  children: string[]
  sync: boolean
}

export type CategoryRecord = Record<string, unknown> & { id: number; display?: string }