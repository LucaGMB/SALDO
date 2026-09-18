import api from '@/lib/axios'
import type { CategoryDto, CategoryType, CreateCategoryPayload } from '@/types/api'

export async function listCategories(type?: CategoryType): Promise<CategoryDto[]> {
  const { data } = await api.get<CategoryDto[]>('/api/v1/categories', {
    params: { type },
  })
  return data
}

export async function createCategory(payload: CreateCategoryPayload): Promise<CategoryDto> {
  const { data } = await api.post<CategoryDto>('/api/v1/categories', payload)
  return data
}
